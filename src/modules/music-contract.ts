import { z } from "zod";

export const musicKind = z.enum(["artist", "release-group"]);
export type MusicKind = z.infer<typeof musicKind>;
export const mbid = z.uuid().transform((value) => value.toLowerCase());
export type MusicItem = {
  provider: "musicbrainz";
  id: string;
  kind: MusicKind;
  name: string;
  disambiguation: string | null;
  type: string | null;
  country: string | null;
  firstReleaseDate: string | null;
  artistCredit: string | null;
};
