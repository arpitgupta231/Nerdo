import { z } from "zod";
import { itunesId } from "./itunes-contract";
import { wikidataId } from "./music-contract";

export const wikipediaLicense =
  "https://creativecommons.org/licenses/by-sa/4.0/";
export function wikipediaTitle(value: unknown) {
  if (typeof value !== "string" || value.length > 1500 || !URL.canParse(value))
    return null;
  const url = new URL(value);
  if (
    url.origin !== "https://en.wikipedia.org" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.startsWith("/wiki/")
  )
    return null;
  try {
    const title = decodeURIComponent(url.pathname.slice(6))
      .replaceAll("_", " ")
      .trim();
    return title.length > 0 &&
      title.length <= 250 &&
      !/[|:#<>\p{Cc}\p{Bidi_Control}]/u.test(title)
      ? title
      : null;
  } catch {
    return null;
  }
}
// Only short encyclopedia prose. Skip potential quoted third-party material,
// controls, markup, or partial sentences instead of guessing or rewriting it.
export function shortIntro(raw: string) {
  const text = raw.replace(/\s+/gu, " ").trim();
  if (/[<>"“”«»\p{Cc}\p{Bidi_Control}]/u.test(text) || text.length < 20)
    return null;
  const sentences = [
    ...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text),
  ]
    .slice(0, 2)
    .map((x) => x.segment.trim());
  if (
    !sentences.length ||
    !/[.!?]$/.test(sentences[0]) ||
    sentences[0].length > 500
  )
    return null;
  const excerpt = sentences.join(" ");
  return excerpt.length <= 500 && /[.!?]$/.test(excerpt)
    ? excerpt
    : sentences[0];
}

export const wikipediaIntro = z
  .strictObject({
    artistId: itunesId,
    itemId: wikidataId,
    article: z.string().refine((v) => wikipediaTitle(v) !== null),
    title: z.string().min(1).max(250),
    revision: itunesId,
    text: z
      .string()
      .min(20)
      .max(500)
      .refine((v) => shortIntro(v) === v),
  })
  .refine((v) => wikipediaTitle(v.article) === v.title);
export type WikipediaIntro = z.infer<typeof wikipediaIntro>;
export const wikipediaArtistData = z.strictObject({
  intro: wikipediaIntro.nullable(),
});
