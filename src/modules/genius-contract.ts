import { z } from "zod";

export const geniusArtistSlug = z.string().regex(/^[A-Za-z0-9_-]{1,150}$/);
export function geniusArtistLink(value: unknown, slug?: string) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  const match = /^\/artists\/([A-Za-z0-9_-]{1,150})\/?$/.exec(url.pathname);
  if (
    url.origin !== "https://genius.com" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !match ||
    (slug !== undefined && match[1] !== slug)
  )
    return null;
  return "https://genius.com/artists/" + match[1];
}
export const geniusEnrichment = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("ready"),
    link: z.string().refine((v) => geniusArtistLink(v) === v),
  }),
  z.strictObject({ status: z.enum(["disabled", "unavailable", "unlinked"]) }),
]);
export type GeniusEnrichment = z.infer<typeof geniusEnrichment>;
