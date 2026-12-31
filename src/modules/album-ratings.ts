import "server-only";
import { ApiError } from "@/lib/api/http";
import { asViewer, findAlbum, importAlbum } from "@/lib/database";
import type { AlbumSource, AlbumRating } from "./album-contract";
import { withMember } from "./library";
import type { LibraryEntry } from "./library-types";
import type { LogEntry } from "./library-validation";
import { addLog, albumRating, updateEntry } from "./library-repository";
import { verifyITunesTag } from "./itunes-catalog";

type Change = Pick<AlbumRating, "target"> & Partial<LibraryEntry>;
type Listen = Pick<AlbumRating, "target"> & Omit<LogEntry, "id">;
const changed = () =>
  new ApiError(409, "conflict", "Album identity changed. Reload the album.");

function assertTarget(actual: AlbumSource, expected: AlbumSource) {
  if (actual.provider !== expected.provider || actual.id !== expected.id)
    throw changed();
}

async function verifiedImport(source: AlbumSource) {
  if (source.provider !== "itunes")
    throw new ApiError(
      410,
      "legacy_catalogue",
      "New entries use the iTunes catalogue. Existing entries are preserved.",
    );
  const item = await verifyITunesTag("album", source.id);
  if (item.kind !== "album") throw changed();
  return importAlbum(source, {
    title: item.name,
    date: item.releaseDate,
    artists: item.artistCredit ? [item.artistCredit] : [],
    genres: item.genre ? [item.genre] : [],
  });
}

// Never reinterpret a verified release group as a single store edition.
async function resolve(source: AlbumSource, change?: Change | Listen) {
  const stored = await findAlbum(source);
  const target = stored?.target ?? source;
  if (!change) return stored ?? { target };
  assertTarget(target, change.target);
  const create =
    "date" in change ||
    change.rating != null ||
    change.favourite ||
    change.watchlist ||
    change.review;
  if (!create) return stored ?? { target };
  if (stored && (!stored.needsMetadata || target.provider !== "itunes"))
    return stored;
  // A previously saved placeholder is already a verified ID. Missing metadata
  // or provider downtime must not prevent a member updating that entry.
  try {
    const resolved = await verifiedImport(source);
    assertTarget(resolved.target, target);
    if (stored && resolved.id !== stored.id) throw changed();
    return resolved;
  } catch (error) {
    if (stored && error instanceof ApiError && error.status !== 409)
      return stored;
    throw error;
  }
}

export async function memberAlbumRating(
  request: Request,
  source: AlbumSource,
  change?: Change,
): Promise<AlbumRating> {
  // Do not hold a member transaction open while waiting on a provider.
  const member = await withMember(request, async (_db, id) => id);
  const resolved = await resolve(source, change);
  const { target, ...updates } = change ?? { target: resolved.target };
  if (!("id" in resolved))
    return {
      target,
      rating: null,
      favourite: false,
      watchlist: false,
      review: null,
      spoiler: false,
      average: null,
      ratingCount: 0,
    };
  const { id } = resolved;
  return asViewer(member, async (db) => {
    const {
      rating,
      favourite,
      watchlist,
      review,
      spoiler,
      average,
      ratingCount,
    } = change
      ? await updateEntry(db, { ...updates, id })
      : await albumRating(db, id);
    return {
      target,
      rating,
      favourite,
      watchlist,
      review,
      spoiler,
      average,
      ratingCount,
    };
  });
}

export async function logAlbumListen(
  request: Request,
  source: AlbumSource,
  listen: Listen,
) {
  const member = await withMember(request, async (_db, id) => id);
  const resolved = await resolve(source, listen);
  if (!("id" in resolved)) throw changed();
  return asViewer(member, (db) =>
    addLog(db, { id: resolved.id, date: listen.date, note: listen.note }),
  );
}
