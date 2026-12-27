import { z } from "zod";
import { mbid, wikidataId, type MusicKind } from "@/modules/music-contract";

const property = { artist: "P434", "release-group": "P436" };
const result = z.object({
  results: z.object({
    bindings: z
      .array(
        z.object({
          description: z.object({
            type: z.literal("literal"),
            "xml:lang": z.literal("en"),
            value: z
              .string()
              .trim()
              .min(1)
              .max(250)
              .regex(/^[^\p{Cc}]+$/u),
          }),
        }),
      )
      .length(1),
  }),
});

// Select only the English description. Never download the entity's full claims.
export async function readDescription(
  kind: MusicKind,
  id: string,
  qid: string,
  signal: AbortSignal,
) {
  const item = wikidataId.parse(qid);
  const query = `SELECT ?description WHERE {
    wd:${item} wdt:${property[kind]} "${mbid.parse(id)}" ;
      schema:description ?description .
    FILTER(LANG(?description) = "en")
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
  const text = parsed.data?.results.bindings[0].description.value;
  return text && !/\bdisambiguation page\b/i.test(text) ? text : null;
}
