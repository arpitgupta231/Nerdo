import { z } from "zod";
import { body, endpoint, ApiError } from "@/lib/api/http";
import { albumSource } from "@/modules/album-contract";
import { afterLibraryWrite } from "@/lib/api/library-write";
import { memberAlbumRating, logAlbumListen } from "@/modules/album-ratings";
import { entryPatch, logEntry } from "@/modules/library-validation";

export const GET = endpoint((request) => {
  const params = new URL(request.url).searchParams;
  const source = albumSource.safeParse(Object.fromEntries(params));
  if (!source.success || params.size !== 2)
    throw new ApiError(400, "invalid_request", "Choose one album.");
  return memberAlbumRating(request, source.data);
});

const identity = { source: albumSource, target: albumSource };
const patch = z
  .strictObject({
    ...identity,
    rating: entryPatch.shape.rating,
    favourite: entryPatch.shape.favourite,
    watchlist: entryPatch.shape.watchlist,
    review: entryPatch.shape.review,
    spoiler: entryPatch.shape.spoiler,
  })
  .refine(
    (v) =>
      (v.rating !== undefined ||
        v.favourite !== undefined ||
        v.watchlist !== undefined ||
        v.review !== undefined) &&
      (v.spoiler === undefined || v.review !== undefined) &&
      !(v.review === null && v.spoiler),
  );
const listen = z.strictObject({
  ...identity,
  date: logEntry.shape.date,
  note: logEntry.shape.note,
});

export const PATCH = endpoint(async (request) => {
  const { source, ...change } = await body(request, patch);
  return afterLibraryWrite(memberAlbumRating(request, source, change));
});

export const POST = endpoint(async (request) => {
  const { source, ...entry } = await body(request, listen);
  return afterLibraryWrite(logAlbumListen(request, source, entry));
});
