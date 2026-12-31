import { z } from "zod";

export const lastfmChartKind = z.enum(["artists", "tracks"]);
export type LastfmChartKind = z.infer<typeof lastfmChartKind>;

const label = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);

// Official responses may still use HTTP links. Upgrade only the exact
// Last.fm origin, never fetch links found in a chart response.
export function lastfmChartLink(value: string, kind: LastfmChartKind) {
  if (!URL.canParse(value) || value.length > 2048) return;
  const url = new URL(value);
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.hostname !== "www.last.fm" ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    return;
  const shape =
    kind === "artists" ? /^\/music\/[^/]+$/ : /^\/music\/[^/]+\/_\/[^/]+$/;
  if (!shape.test(url.pathname)) return;
  url.protocol = "https:";
  return url.href;
}

const rank = z.number().int().min(1).max(10);
const chartLink = (kind: LastfmChartKind) =>
  z.string().refine((value) => lastfmChartLink(value, kind) === value);
const artistRow = z.strictObject({
  rank,
  name: label,
  url: chartLink("artists"),
});
const trackRow = z.strictObject({
  rank,
  name: label,
  artist: label,
  url: chartLink("tracks"),
});
const ranked = <T extends { rank: number; url: string }>(rows: T[]) =>
  rows.every((row, i) => row.rank === i + 1) &&
  new Set(rows.map((row) => row.url)).size === rows.length;

const artistChart = z.strictObject({
  available: z.literal(true),
  kind: z.literal("artists"),
  items: z.array(artistRow).min(1).max(10).refine(ranked),
});
const trackChart = z.strictObject({
  available: z.literal(true),
  kind: z.literal("tracks"),
  items: z.array(trackRow).min(1).max(10).refine(ranked),
});
const unavailableChart = z.strictObject({
  available: z.literal(false),
  kind: lastfmChartKind,
});
export const lastfmChart = z.union([artistChart, trackChart, unavailableChart]);
export type LastfmChart = z.infer<typeof lastfmChart>;
export type AvailableLastfmChart = Extract<LastfmChart, { available: true }>;
