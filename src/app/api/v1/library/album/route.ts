import { z } from "zod";
import { body, endpoint, ApiError } from "@/lib/api/http";
import { albumSource } from "@/modules/album-contract";
import { memberAlbumRating } from "@/modules/album-ratings";
import { ratingValue } from "@/modules/library-validation";

export const GET = endpoint((request) => {
  const params = new URL(request.url).searchParams;
  const source = albumSource.safeParse(Object.fromEntries(params));
  if (!source.success || params.size !== 2)
    throw new ApiError(400, "invalid_request", "Choose one album.");
  return memberAlbumRating(request, source.data);
});
const patch = z
  .strictObject({
    source: albumSource,
    target: albumSource,
    rating: ratingValue.optional(),
    favourite: z.boolean().optional(),
  })
  .refine((v) => v.rating !== undefined || v.favourite !== undefined);
export const PATCH = endpoint(async (request) => {
  const { source, ...change } = await body(request, patch);
  return memberAlbumRating(request, source, change);
});
