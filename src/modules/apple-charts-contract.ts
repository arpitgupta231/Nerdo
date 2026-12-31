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
    storefront: z.literal("US"),
    albums: z
      .array(
        z.strictObject({
          rank: z.number().int().min(1).max(10),
          id: itunesId,
          name: label,
          artist: label,
          url: z.string().refine((value) => {
            if (!URL.canParse(value)) return false;
            const url = new URL(value);
            return (
              url.origin === "https://music.apple.com" &&
              !url.username &&
              !url.password &&
              !url.search &&
              !url.hash &&
              /^\/us\/album\/[^/]+\/[1-9]\d{0,15}$/.test(url.pathname)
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
