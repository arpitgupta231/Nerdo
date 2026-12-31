import "server-only";
import { ApiError } from "@/lib/api/http";
import { asViewer, findAlbum, importAlbum } from "@/lib/database";
import type { AlbumSource, AlbumRating } from "./album-contract";
import { withMember } from "./library";
import { albumRating, updateEntry } from "./library-repository";
import { verifyITunesTag } from "./itunes-catalog";

type Change = Pick<AlbumRating, "target"> &
  Partial<Pick<AlbumRating, "rating" | "favourite">>;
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
  // Old alias mappings are authoritative; a new store identity is one edition.
  // Never infer a new cross-provider identity from names or remote metadata.
  const target = source;
  if (change) assertTarget(target, change.target);
  const create =
    change &&
    ((change.rating !== undefined && change.rating !== null) ||
      change.favourite === true);
  if (!create) return { target };
  if (source.provider !== "itunes")
    throw new ApiError(
      410,
      "legacy_catalogue",
      "New ratings use the iTunes catalogue. Existing ratings are preserved.",
    );
  await verifyITunesTag("album", source.id);
  return importAlbum(source, "Album edition " + source.id);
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
