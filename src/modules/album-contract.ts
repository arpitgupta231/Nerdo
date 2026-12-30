import { z } from "zod";
import { itunesId } from "./itunes-contract";
import { coverMbid } from "./album-cover";

export const albumSource = z.discriminatedUnion("provider", [
  z.strictObject({ provider: z.literal("itunes"), id: itunesId }),
  z.strictObject({ provider: z.literal("musicbrainz"), id: coverMbid }),
]);
export type AlbumSource = z.infer<typeof albumSource>;
export type AlbumRating = {
  target: AlbumSource;
  rating: number | null;
  favourite: boolean;
  average: number | null;
  ratingCount: number;
};
