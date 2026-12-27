import { z } from "zod";
import {
  decimalCatalogId,
  type CatalogSource,
} from "@/modules/catalog-identity";

const properties = {
  artist: "P2850",
  album: "P2281",
  movie: "P4947",
  tv: "P4983",
} satisfies Record<CatalogSource["kind"], string>;

const binding = z.object({
  item: z.object({
    type: z.literal("uri"),
    value: z
      .string()
      .regex(/^https?:\/\/www\.wikidata\.org\/entity\/Q[1-9]\d{0,14}$/),
  }),
  externalId: z.object({ type: z.literal("literal"), value: z.string() }),
  description: z.object({
    type: z.literal("literal"),
    "xml:lang": z.literal("en"),
    value: z
      .string()
      .trim()
      .min(1)
      .max(250)
      .regex(/^[^<>\p{Cc}\p{Bidi_Control}]+$/u)
      .refine((text) => !/\bdisambiguation page\b/i.test(text)),
  }),
});
const result = z.object({
  results: z.object({ bindings: z.tuple([binding]) }),
});

export async function lookupWikidata(
  kind: keyof typeof properties,
  id: string,
  signal?: AbortSignal,
): Promise<{ itemId: string; description: string } | null> {
  if (
    signal?.aborted ||
    !Object.hasOwn(properties, kind) ||
    !decimalCatalogId.safeParse(id).success
  )
    return null;

  // Keep candidates without an English description in the ambiguity check.
  // A second item or a second direct ID on this item also yields a second row.
  const property = properties[kind];
  const query = `SELECT DISTINCT ?item ?externalId ?description WHERE {
    ?item wdt:${property} "${id}" ; wdt:${property} ?externalId .
    OPTIONAL {
      ?item schema:description ?description .
      FILTER(LANG(?description) = "en")
      FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 }
    }
  } LIMIT 2`;
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  try {
    const timeout = AbortSignal.timeout(5000);
    const deadline = signal ? AbortSignal.any([timeout, signal]) : timeout;
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: deadline,
    });
    if (response.status !== 200 || response.headers.has("retry-after")) {
      await response.body?.cancel();
      return null;
    }
    const row = result.safeParse(await response.json()).data?.results
      .bindings[0];
    if (deadline.aborted || !row || row.externalId.value !== id) return null;
    return {
      itemId: row.item.value.slice(row.item.value.lastIndexOf("/") + 1),
      description: row.description.value,
    };
  } catch {
    return null;
  }
}
