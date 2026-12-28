import { z } from "zod";
import { coverMbid, type CoverCandidate } from "@/modules/album-cover";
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

const description = z.object({
  type: z.literal("literal"),
  "xml:lang": z.literal("en"),
  value: z
    .string()
    .trim()
    .min(1)
    .max(250)
    .regex(/^[^<>\p{Cc}\p{Bidi_Control}]+$/u),
});
const binding = z.object({
  item: z.object({
    type: z.literal("uri"),
    value: z
      .string()
      .regex(/^https?:\/\/www\.wikidata\.org\/entity\/Q[1-9]\d{0,14}$/),
  }),
  externalId: z.object({ type: z.literal("literal"), value: z.string() }),
  description: z.unknown().optional(),
  releases: z.unknown().optional(),
  groups: z.unknown().optional(),
  artist: z.unknown().optional(),
  owner: z.unknown().optional(),
});
const result = z.object({
  results: z.object({ bindings: z.tuple([binding]) }),
});

export type CatalogMetadata = {
  itemId: string;
  description?: string;
  cover?: CoverCandidate;
  music?: { kind: "artist" | "album"; mbid: string };
};

// A concatenation of multiple distinct IDs cannot parse as one MBID. Keep the
// text independently usable even when the release evidence is ambiguous.
const identifiers = z.object({
  type: z.literal("literal"),
  value: z.union([z.literal(""), coverMbid]),
});
function albumCover(
  row: z.output<typeof binding>,
  itemId: string,
): CoverCandidate | undefined {
  const release = identifiers.safeParse(row.releases).data?.value;
  const group = identifiers.safeParse(row.groups).data?.value;
  if (release === undefined || group === undefined || release === group) return;
  const identity = { collectionId: row.externalId.value, itemId };
  return release
    ? { ...identity, kind: "release", mbid: release }
    : { ...identity, kind: "release-group", mbid: group };
}

export async function lookupWikidata(
  kind: keyof typeof properties,
  id: string,
  signal?: AbortSignal,
): Promise<CatalogMetadata | null> {
  if (
    signal?.aborted ||
    !Object.hasOwn(properties, kind) ||
    !decimalCatalogId.safeParse(id).success
  )
    return null;

  // Keep candidates without an English description in the ambiguity check.
  // A second item or a second direct ID on this item also yields a second row.
  const property = properties[kind];
  const album = kind === "album";
  const artist = kind === "artist";
  // Keep reverse owners in separate rows so a shared MBID fails the one-row check.
  const coverFields = album
    ? `
    (GROUP_CONCAT(DISTINCT COALESCE(?release, ""); SEPARATOR="|") AS ?releases)
    (GROUP_CONCAT(DISTINCT COALESCE(?group, ""); SEPARATOR="|") AS ?groups) ?owner`
    : artist
      ? " ?artist ?owner"
      : "";
  const coverLinks = album
    ? `
    OPTIONAL { ?item wdt:P5813 ?release . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }
    OPTIONAL { ?item wdt:P436 ?group . ?owner wdt:P436 ?group . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }`
    : artist
      ? `OPTIONAL { ?item wdt:P434 ?artist . ?owner wdt:P434 ?artist . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }`
      : "";
  const query = `SELECT DISTINCT ?item ?externalId ?description${coverFields} WHERE {
    ?item wdt:${property} "${id}" ; wdt:${property} ?externalId .
    OPTIONAL {
      ?item schema:description ?description .
      FILTER(LANG(?description) = "en")
      FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 }
    }${coverLinks}
  }${album ? " GROUP BY ?item ?externalId ?description ?owner" : ""} LIMIT 2`;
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
    const itemId = row.item.value.slice(row.item.value.lastIndexOf("/") + 1);
    const text = description.safeParse(row.description).data?.value;
    if (text && /\bdisambiguation page\b/i.test(text)) return null;
    const cover = album ? albumCover(row, itemId) : undefined;
    const owner = z
      .object({ type: z.literal("uri"), value: z.literal(row.item.value) })
      .safeParse(row.owner);
    const musicId = artist
      ? identifiers.safeParse(row.artist).data?.value
      : album && cover
        ? identifiers.safeParse(row.groups).data?.value
        : undefined;
    const music =
      owner.success && musicId && (kind === "album" || kind === "artist")
        ? ({ kind, mbid: musicId } as const)
        : undefined;
    if (!text && !cover && !music) return null;
    return {
      itemId,
      ...(text && { description: text }),
      ...(cover && { cover }),
      ...(music && { music }),
    };
  } catch {
    return null;
  }
}
