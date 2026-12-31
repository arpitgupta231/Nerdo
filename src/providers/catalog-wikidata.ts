import { z } from "zod";
import { geniusArtistSlug, geniusArtistLink } from "@/modules/genius-contract";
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
  wikipedia: z.unknown().optional(),
  geniusSlug: z.unknown().optional(),
  releases: z.unknown().optional(),
  groups: z.unknown().optional(),
  artist: z.unknown().optional(),
  owner: z.unknown().optional(),
  disambiguation: z.unknown().optional(),
});
const result = z.object({
  results: z.object({ bindings: z.tuple([binding]) }),
});

export type CatalogMetadata = {
  itemId: string;
  description?: string;
  wikipedia?: string;
  geniusLink?: string;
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

async function resolveWikidata(
  kind: keyof typeof properties,
  id: string,
  signal?: AbortSignal,
  forRating = false,
  serverAgent?: string,
): Promise<CatalogMetadata | "absent" | null> {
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
    (GROUP_CONCAT(DISTINCT COALESCE(?group, ""); SEPARATOR="|") AS ?groups) ?owner ?disambiguation`
    : artist
      ? " ?artist ?owner ?geniusSlug"
      : "";
  const coverLinks = album
    ? `
    OPTIONAL { ?item wdt:P31 wd:Q4167410 . BIND(true AS ?disambiguation) }
    OPTIONAL { ?item wdt:P5813 ?release . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }
    OPTIONAL { ?item wdt:P436 ?group . ?owner wdt:P436 ?group . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }`
    : artist
      ? `OPTIONAL { ?item wdt:P434 ?artist . ?owner wdt:P434 ?artist . FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }
      OPTIONAL {
        ?item wdt:P2373 ?geniusSlug .
        FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 }
        FILTER NOT EXISTS { ?item wdt:P2373 ?alternateGenius . FILTER(?alternateGenius != ?geniusSlug) }
        FILTER NOT EXISTS { ?otherGeniusOwner wdt:P2373 ?geniusSlug . FILTER(?otherGeniusOwner != ?item) }
      }`
      : "";
  const query = `SELECT DISTINCT ?item ?externalId ?description ?wikipedia${coverFields} WHERE {
    ?item wdt:${property} "${id}" ; wdt:${property} ?externalId .
    OPTIONAL {
      ?item schema:description ?description .
      FILTER(LANG(?description) = "en")
      FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 }
    }
    OPTIONAL { ?wikipedia schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
      FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 } }
    ${coverLinks}
  }${album ? " GROUP BY ?item ?externalId ?description ?wikipedia ?owner ?disambiguation" : ""} LIMIT 2`;
  const url = new URL("https://query.wikidata.org/sparql");
  url.search = new URLSearchParams({ query, format: "json" }).toString();
  try {
    const timeout = AbortSignal.timeout(5000);
    const deadline = signal ? AbortSignal.any([timeout, signal]) : timeout;
    const response = await fetch(url, {
      ...(forRating || serverAgent
        ? {
            headers: {
              "User-Agent":
                serverAgent ??
                "Nerdo/0.1.0 (https://github.com/arpitgupta231/Nerdo)",
            },
          }
        : {}),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: deadline,
    });
    if (response.status !== 200 || response.headers.has("retry-after")) {
      await response.body?.cancel();
      return null;
    }
    const payload = await response.json();
    if (
      !deadline.aborted &&
      Array.isArray(payload?.results?.bindings) &&
      payload.results.bindings.length === 0
    )
      return "absent";
    const row = result.safeParse(payload).data?.results.bindings[0];
    if (
      deadline.aborted ||
      !row ||
      row.disambiguation !== undefined ||
      row.externalId.value !== id
    )
      return null;
    const itemId = row.item.value.slice(row.item.value.lastIndexOf("/") + 1);
    const text = description.safeParse(row.description).data?.value;
    if (text && /\bdisambiguation page\b/i.test(text)) return null;
    if (
      forRating &&
      album &&
      row.owner === undefined &&
      identifiers.safeParse(row.groups).data?.value === "" &&
      identifiers.safeParse(row.releases).data?.value === ""
    )
      return "absent";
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
    const wiki = z
      .object({
        type: z.literal("uri"),
        value: z.string().refine((value) => {
          if (!URL.canParse(value)) return false;
          const url = new URL(value);
          return (
            url.origin === "https://en.wikipedia.org" &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash &&
            url.pathname.startsWith("/wiki/") &&
            url.pathname.length > 6
          );
        }),
      })
      .safeParse(row.wikipedia).data?.value;
    const geniusSlug = artist
      ? z
          .object({ type: z.literal("literal"), value: geniusArtistSlug })
          .safeParse(row.geniusSlug).data?.value
      : undefined;
    const geniusLink = geniusSlug
      ? geniusArtistLink("https://genius.com/artists/" + geniusSlug, geniusSlug)
      : null;
    if (!text && !cover && !music && !wiki && !geniusLink) return null;
    return {
      itemId,
      ...(text && { description: text }),
      ...(wiki && { wikipedia: wiki }),
      ...(geniusLink && { geniusLink }),
      ...(cover && { cover }),
      ...(music && { music }),
    };
  } catch {
    return null;
  }
}

export async function lookupWikidata(
  kind: keyof typeof properties,
  id: string,
  signal?: AbortSignal,
  serverAgent?: string,
) {
  const match = await resolveWikidata(kind, id, signal, false, serverAgent);
  return match === "absent" ? null : match;
}

// An outage, an ambiguous item or a release-only match is never evidence
// that a collection should receive a new edition identity.
export async function albumEvidence(id: string) {
  const result = await resolveWikidata("album", id, undefined, true);
  if (result === "absent") return { scope: "edition" } as const;
  if (result?.music?.kind === "album") {
    // A group is suitable for a post, but cannot establish the store edition.
    if (result.cover?.kind !== "release") return { scope: "edition" } as const;
    return {
      releaseId: result.cover.mbid,
      scope: "group",
      id: result.music.mbid,
      itemId: result.itemId,
    } as const;
  }
  return null;
}
