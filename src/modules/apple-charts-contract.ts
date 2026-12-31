import { z } from "zod";
import { itunesId } from "./itunes-contract";

const label = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^\p{Cc}\p{Bidi_Control}]+$/u);
export const appleChart = z
  .strictObject({
    storefront: z.literal("IN"),
    albums: z
      .array(
        z.strictObject({
          rank: z.number().int().min(1).max(10),
          id: itunesId,
          name: label,
          artist: label,
          url: z.string().refine((value) => {
            if (!URL.canParse(value) || value.length > 2048) return false;
            const url = new URL(value);
            return (
              url.origin === "https://music.apple.com" &&
              !url.username &&
              !url.password &&
              !url.search &&
              !url.hash &&
              /^\/in\/album\/[^/]+\/[1-9]\d{0,15}$/.test(url.pathname) &&
              itunesId.safeParse(url.pathname.split("/").at(-1)).success
            );
          }),
        }),
      )
      .min(1)
      .max(10),
  })
  .refine(
    (chart) =>
      chart.albums.every(
        (a, i) => a.rank === i + 1 && a.url.endsWith("/" + a.id),
      ) && new Set(chart.albums.map((a) => a.id)).size === chart.albums.length,
  );
export type AppleChart = z.infer<typeof appleChart>;

const songURL = z.string().refine((value) => {
  if (!URL.canParse(value) || value.length > 2048) return false;
  const url = new URL(value);
  return (
    url.origin === "https://music.apple.com" &&
    !url.username &&
    !url.password &&
    !url.hash &&
    /^\/in\/album\/[^/]+\/[1-9]\d{0,15}$/.test(url.pathname) &&
    /^\?i=[1-9]\d{0,15}$/.test(url.search) &&
    itunesId.safeParse(url.pathname.split("/").at(-1)).success &&
    itunesId.safeParse(url.searchParams.get("i")).success
  );
});

export const appleTrackChart = z
  .strictObject({
    storefront: z.literal("IN"),
    tracks: z
      .array(
        z.strictObject({
          rank: z.number().int().min(1).max(10),
          id: itunesId,
          name: label,
          artist: label,
          url: songURL,
        }),
      )
      .min(1)
      .max(10),
  })
  .refine(
    (chart) =>
      chart.tracks.every(
        (row, i) =>
          row.rank === i + 1 &&
          // The path contains an album ID; the i parameter identifies the exact song.
          URL.canParse(row.url) &&
          new URL(row.url).searchParams.get("i") === row.id,
      ) &&
      new Set(chart.tracks.map((row) => row.id)).size === chart.tracks.length,
  );
export type AppleTrackChart = z.infer<typeof appleTrackChart>;
