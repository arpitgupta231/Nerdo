import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { retryDelay, retrySeconds } from "@/integrations/music/provider-limit";
import {
  lastfmChart,
  lastfmChartLink,
  type AvailableLastfmChart,
  type LastfmChartKind,
} from "@/modules/lastfm-charts-contract";

export const lastfmChartsURL = "https://ws.audioscrobbler.com/2.0/";
export const lastfmChartLimit = 10;
const maxBytes = 128 * 1024;
const userAgent = "Nerdo/1.0 (Last.fm chart discovery; supportnerdo@gmail.com)";
const upstreamArtist = z.object({ name: z.string(), url: z.string() });
const upstreamTrack = z.object({
  name: z.string(),
  url: z.string(),
  artist: z.object({ name: z.string() }),
});
const artistPayload = z.object({
  artists: z.object({
    artist: z.array(upstreamArtist).min(1).max(lastfmChartLimit),
  }),
});
const trackPayload = z.object({
  tracks: z.object({
    track: z.array(upstreamTrack).min(1).max(lastfmChartLimit),
  }),
});
const providerError = z.object({ error: z.number().int() });

async function json(response: Response) {
  const stream = response.body?.getReader();
  if (!stream) throw new Error("Missing chart response");
  const chunks = new Uint8Array(maxBytes);
  let size = 0;
  try {
    while (true) {
      const part = await stream.read();
      if (part.done) break;
      if (size + part.value.length > chunks.length) {
        await stream.cancel();
        throw new Error("Large chart response");
      }
      chunks.set(part.value, size);
      size += part.value.length;
    }
    return JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(chunks.subarray(0, size)),
    ) as unknown;
  } finally {
    stream.releaseLock();
  }
}

function unavailable(ms: number) {
  return new ApiError(
    503,
    "provider_unavailable",
    "Last.fm chart temporarily unavailable.",
    retrySeconds(ms),
  );
}

// A fixed endpoint and bounded responses; no user-selected URL, no auth
// sessions, provider keys never returned/printed, no retry loop.
export function createLastfmCharts(
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  let pausedUntil = 0;
  return async (
    kind: LastfmChartKind,
    apiKey: string,
  ): Promise<AvailableLastfmChart> => {
    const now = Date.now();
    if (now < pausedUntil) throw unavailable(pausedUntil - now);
    const url = new URL(lastfmChartsURL);
    url.search = new URLSearchParams({
      method: kind === "artists" ? "chart.gettopartists" : "chart.gettoptracks",
      api_key: apiKey,
      format: "json",
      limit: String(lastfmChartLimit),
      page: "1",
    }).toString();
    let retry = 60000;
    try {
      const response = await fetcher(url, {
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json", "User-Agent": userAgent },
        signal: AbortSignal.timeout(8000),
      });
      retry = retryDelay(response.headers.get("Retry-After"), retry);
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error("Unavailable chart");
      }
      const payload = await json(response);
      const failure = providerError.safeParse(payload).data;
      if (failure) {
        // Error 29 means throttled; credentials/suspension failures should
        // not be hammered. The HTTP error and Retry-After remain generic.
        if (failure.error === 29) retry = Math.max(retry, 300000);
        if ([4, 10, 26].includes(failure.error))
          retry = Math.max(retry, 3600000);
        throw new Error("Unavailable chart");
      }
      const items =
        kind === "artists"
          ? artistPayload.parse(payload).artists.artist.map((item, i) => ({
              name: item.name,
              rank: i + 1,
              url: lastfmChartLink(item.url, kind),
            }))
          : trackPayload.parse(payload).tracks.track.map((item, i) => ({
              name: item.name,
              artist: item.artist.name,
              rank: i + 1,
              url: lastfmChartLink(item.url, kind),
            }));
      const chart = lastfmChart.parse({ available: true, kind, items });
      if (!chart.available) throw new Error("Invalid chart");
      return chart;
    } catch {
      pausedUntil = Math.max(pausedUntil, Date.now() + retry);
      throw unavailable(pausedUntil - Date.now());
    }
  };
}
