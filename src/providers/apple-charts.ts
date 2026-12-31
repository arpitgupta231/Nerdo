import "server-only";
import { z } from "zod";
import { appleChart, type AppleChart } from "@/modules/apple-charts-contract";
import { itunesId } from "@/modules/itunes-contract";
import { storeLink } from "@/integrations/music/metadata";
import { ApiError } from "@/lib/api/http";

// Apple's public Marketing Tools RSS feed. No Apple Music API token or
// audio/artwork URLs. Never substitute a local popularity ranking.
export const albumChartURL =
  "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/albums.json";
const payload = z.object({
  feed: z.object({
    country: z.literal("us"),
    results: z
      .array(
        z.object({
          kind: z.literal("albums"),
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

export function createAppleCharts(
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  let pausedUntil = 0;
  return async (): Promise<AppleChart> => {
    if (Date.now() < pausedUntil)
      throw new ApiError(
        503,
        "provider_unavailable",
        "Album chart temporarily unavailable.",
        Math.ceil((pausedUntil - Date.now()) / 1000),
      );
    try {
      const response = await fetcher(albumChartURL, {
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
      const parsed = payload.safeParse(await response.json()).data;
      if (!parsed) throw new Error("invalid chart");
      return appleChart.parse({
        storefront: "US",
        albums: parsed.feed.results.map((row, index) => ({
          rank: index + 1,
          id: row.id,
          name: row.name,
          artist: row.artistName,
          url: storeLink(row.url, "album", row.id),
        })),
      });
    } catch {
      pausedUntil = Math.max(pausedUntil, Date.now() + 60000);
      throw new ApiError(
        503,
        "provider_unavailable",
        "Album chart temporarily unavailable.",
        Math.ceil((pausedUntil - Date.now()) / 1000),
      );
    }
  };
}
