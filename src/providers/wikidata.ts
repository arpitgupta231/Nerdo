import { z } from "zod";
import { mbid, wikidataId, type MusicKind } from "@/modules/music-contract";

const property = { artist: "P434", "release-group": "P436" };
const description = z.object({
  type: z.literal("literal"),
  "xml:lang": z.literal("en"),
  value: z
    .string()
    .trim()
    .min(1)
    .max(250)
    .regex(/^[^\p{Cc}]+$/u),
});
const result = z.object({
  results: z.object({
    bindings: z
      .array(
        z.object({
          description: z.unknown().optional(),
          image: z.unknown().optional(),
        }),
      )
      .min(1)
      .max(2),
  }),
});

// Never request a portrait for a release group or search result.
export async function readLinkedMetadata(
  kind: MusicKind,
  id: string,
  qid: string,
  signal: AbortSignal,
) {
  const item = wikidataId.parse(qid);
  const artist = kind === "artist";
  const query = `SELECT ?description${artist ? " ?image" : ""} WHERE {
    wd:${item} wdt:${property[kind]} "${mbid.parse(id)}" .
    OPTIONAL { wd:${item} schema:description ?description . FILTER(LANG(?description) = "en") }
    ${artist ? `OPTIONAL { wd:${item} wdt:P18 ?image }` : ""}
    FILTER NOT EXISTS { wd:${item} wdt:P31 wd:Q4167410 }
  } LIMIT 2`;
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (!response.ok) return null;
  const parsed = result.safeParse(await response.json());
  const rows = parsed.data?.results.bindings;
  if (!rows) return null;
  const text = description.safeParse(rows[0].description).data?.value;
  if (text && /\bdisambiguation page\b/i.test(text)) return null;
  if (
    rows.length > 1 &&
    (!rows[0].image ||
      !rows[1].image ||
      description.safeParse(rows[1].description).data?.value !== text)
  )
    return null;
  const image =
    artist && rows.length === 1
      ? z
          .object({ type: z.literal("uri"), value: z.string() })
          .safeParse(rows[0].image).data?.value
      : undefined;
  return text || image ? { description: text, image } : null;
}
