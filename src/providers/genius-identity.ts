import "server-only";
import { z } from "zod";
import { itunesId } from "@/modules/itunes-contract";
import { geniusArtistSlug } from "@/modules/genius-contract";

const item = z.object({
  type: z.literal("uri"),
  value: z
    .string()
    .regex(/^https?:\/\/www\.wikidata\.org\/entity\/Q[1-9]\d{0,14}$/),
});
const literal = (value: z.ZodType<string>) =>
  z.object({ type: z.literal("literal"), value });
const row = z.object({
  item,
  appleId: literal(itunesId),
  geniusId: literal(itunesId),
  slug: literal(geniusArtistSlug),
  geniusOwner: item,
  slugOwner: item,
  disambiguation: z.unknown().optional(),
});
const payload = z.object({
  results: z.object({ bindings: z.array(row).length(1) }),
});
export type GeniusIdentity = { id: string; slug: string };

// Direct, reciprocal, unique identity evidence. No name matching, searching
// Genius by artist names, or client-supplied Genius identifiers.
export async function resolveGeniusArtist(
  appleId: string,
  fetcher: typeof fetch = (...args) => fetch(...args),
): Promise<GeniusIdentity | null> {
  if (!itunesId.safeParse(appleId).success) return null;
  const query = `SELECT DISTINCT ?item ?appleId ?geniusId ?slug ?geniusOwner ?slugOwner ?disambiguation WHERE {
    ?item wdt:P2850 "${appleId}"; wdt:P2850 ?appleId.
    OPTIONAL { ?item wdt:P6351 ?geniusId. ?geniusOwner wdt:P6351 ?geniusId. }
    OPTIONAL { ?item wdt:P2373 ?slug. ?slugOwner wdt:P2373 ?slug. }
    OPTIONAL { ?item wdt:P31 wd:Q4167410. BIND(true AS ?disambiguation) }
  } LIMIT 2`;
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  const response = await fetcher(url, {
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": "Nerdo/0.1.0 (https://github.com/arpitgupta231/Nerdo)",
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok || response.headers.has("retry-after")) {
    await response.body?.cancel();
    throw new Error("Genius identity lookup unavailable");
  }
  const result = payload.safeParse(await response.json()).data?.results
    .bindings[0];
  if (
    !result ||
    result.appleId.value !== appleId ||
    result.disambiguation !== undefined ||
    result.geniusOwner.value !== result.item.value ||
    result.slugOwner.value !== result.item.value
  )
    return null;
  return { id: result.geniusId.value, slug: result.slug.value };
}
