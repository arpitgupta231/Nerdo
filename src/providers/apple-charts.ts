import "server-only";
import { z } from "zod";
import {
  appleChart,
  appleTrackChart,
  type AppleChart,
  type AppleTrackChart,
} from "@/modules/apple-charts-contract";
import { itunesId } from "@/modules/itunes-contract";
import { storeLink } from "@/integrations/music/metadata";
import { ApiError } from "@/lib/api/http";

// Apple's public Marketing Tools RSS feeds. No Apple Music API token or
// audio/artwork URLs. Never substitute a local popularity ranking.
export const albumChartURL =
  "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/albums.json";
export const trackChartURL =
  "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/songs.json";

function chartPayload(kind: "albums" | "songs") {
  return z.object({
    feed: z.object({
      country: z.literal("us"),
      results: z
        .array(
          z.object({
            kind: z.literal(kind),
            id: itunesId,
            name: z.string(),
            artistName: z.string(),
            url: z.string(),
          }),
        )
        .min(1)
        .max(10),
    }),
  });
}

async function readJSON(response: Response) {
  const stream = response.body?.getReader();
  if (!stream) throw new Error("Missing chart response");
  const buffer = new Uint8Array(128 * 1024);
  let size = 0;
  try {
    while (true) {
      const part = await stream.read();
      if (part.done) break;
      if (size + part.value.length > buffer.length) {
        await stream.cancel();
        throw new Error("Large chart response");
      }
      buffer.set(part.value, size);
      size += part.value.length;
    }
    return JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, size)),
    ) as unknown;
  } finally {
    stream.releaseLock();
  }
}

function createFeed<T>(
  url: string,
  label: string,
  parse: (payload: unknown) => T,
  fetcher: typeof fetch,
) {
  let pausedUntil = 0;
  function unavailable() {
    return new ApiError(
      503,
      "provider_unavailable",
      label + " chart temporarily unavailable.",
      Math.max(1, Math.ceil((pausedUntil - Date.now()) / 1000)),
    );
  }
  return async (): Promise<T> => {
    if (Date.now() < pausedUntil) throw unavailable();
    try {
      const response = await fetcher(url, {
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        const retry = response.headers.get("retry-after");
        const now = Date.now();
        const wait =
          retry && /^\d+$/.test(retry)
            ? Number(retry) * 1000
            : Date.parse(retry ?? "") - now;
        pausedUntil =
          now +
          Math.min(86400000, Math.max(60000, Number.isFinite(wait) ? wait : 0));
        throw new Error("chart unavailable");
      }
      return parse(await readJSON(response));
    } catch {
      pausedUntil = Math.max(pausedUntil, Date.now() + 60000);
      throw unavailable();
    }
  };
}

export function createAppleCharts(
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  return createFeed<AppleChart>(
    albumChartURL,
    "Album",
    (raw) => {
      const { feed } = chartPayload("albums").parse(raw);
      return appleChart.parse({
        storefront: "US",
        albums: feed.results.map((row, index) => ({
          rank: index + 1,
          id: row.id,
          name: row.name,
          artist: row.artistName,
          url: storeLink(row.url, "album", row.id),
        })),
      });
    },
    fetcher,
  );
}

export function createAppleTrackCharts(
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  return createFeed<AppleTrackChart>(
    trackChartURL,
    "Track",
    (raw) => {
      const { feed } = chartPayload("songs").parse(raw);
      return appleTrackChart.parse({
        storefront: "US",
        tracks: feed.results.map((row, index) => ({
          rank: index + 1,
          id: row.id,
          name: row.name,
          artist: row.artistName,
          url: row.url,
        })),
      });
    },
    fetcher,
  );
}
