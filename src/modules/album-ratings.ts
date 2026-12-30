import "server-only";
import { ApiError } from "@/lib/api/http";
import { asViewer, findAlbum, importAlbum } from "@/lib/database";
import { albumEvidence } from "@/providers/catalog-wikidata";
import type { AlbumSource, AlbumRating } from "./album-contract";
import { withMember } from "./library";
import { albumRating, updateEntry } from "./library-repository";
import { lookupMusic } from "./music-catalog";
import { readITunesCatalog } from "./itunes-catalog";

type Change = Pick<AlbumRating, "target"> &
  Partial<Pick<AlbumRating, "rating" | "favourite">>;
const unavailable = () =>
  new ApiError(
    503,
    "unavailable",
    "We couldn't verify this album for ratings. Try again later.",
  );
const changed = () =>
  new ApiError(
    409,
    "conflict",
    "Album identity changed. Reload before rating.",
  );

// A rating belongs either to the verified release group or to one exact
// store edition. Never reinterpret an existing vote as the other scope.
async function resolve(source: AlbumSource, change?: Change) {
  const stored = await findAlbum(source);
  if (stored) return stored;
  const evidence =
    source.provider === "itunes"
      ? await albumEvidence(source.id)
      : { scope: "group" as const, id: source.id, itemId: undefined };
  if (!evidence) throw unavailable();
  const target: AlbumSource =
    evidence.scope === "group"
      ? { provider: "musicbrainz", id: evidence.id }
      : source;
  if (change) assertTarget(target, change.target);
  const create =
    change &&
    ((change.rating !== undefined && change.rating !== null) ||
      change.favourite === true);
  if (create && source.provider === "itunes") {
    const result = await readITunesCatalog(
      new URLSearchParams({ kind: "album", id: source.id }),
    );
    if (
      result.item?.kind !== "album" ||
      result.item.provider !== "itunes" ||
      result.item.id !== source.id
    )
      throw unavailable();
  }
  if (evidence.scope === "edition") {
    if (!create) return { target };
    // Only a reference, never a copy of Apple metadata or promotional assets.
    return importAlbum(source, "Album edition " + source.id);
  }
  const item = await lookupMusic("release-group", target.id);
  if (
    item.kind !== "release-group" ||
    item.provider !== "musicbrainz" ||
    item.id !== target.id ||
    ("releaseId" in evidence &&
      (item.edition?.id !== evidence.releaseId ||
        item.wikidataId !== evidence.itemId))
  )
    throw changed();
  if (!create) return (await findAlbum(target)) ?? { target };
  return importAlbum(
    target,
    [item.name, item.artistCredit].filter(Boolean).join(" - "),
    source.provider === "itunes" ? source.id : undefined,
  );
}

function assertTarget(actual: AlbumSource, expected: AlbumSource) {
  if (actual.provider !== expected.provider || actual.id !== expected.id)
    throw changed();
}

export async function memberAlbumRating(
  request: Request,
  source: AlbumSource,
  change?: Change,
): Promise<AlbumRating> {
  // Check membership before consulting the importer. Do not hold a member
  // transaction open while waiting on a provider.
  const member = await withMember(request, async (_db, id) => id);
  const resolved = await resolve(source, change);
  const { target } = resolved;
  if (change) assertTarget(target, change.target);
  if (!("id" in resolved))
    return {
      target,
      rating: null,
      favourite: false,
      average: null,
      ratingCount: 0,
    };
  const { id } = resolved;
  return asViewer(member, async (db) => {
    const { rating, favourite, average, ratingCount } = change
      ? await updateEntry(db, {
          id,
          ...(change.rating !== undefined && { rating: change.rating }),
          ...(change.favourite !== undefined && {
            favourite: change.favourite,
          }),
        })
      : await albumRating(db, id);
    return { target, rating, favourite, average, ratingCount };
  });
}
