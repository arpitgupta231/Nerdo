import { z } from "zod";

export const musicKind = z.enum(["artist", "release-group"]);
export type MusicKind = z.infer<typeof musicKind>;
export const mbid = z.uuid().transform((value) => value.toLowerCase());
export const wikidataId = z.string().regex(/^Q[1-9][0-9]{0,14}$/);
export type ArtistRelease = {
  id: string;
  title: string;
  type: "Album" | "EP" | "Single";
  firstReleaseDate: string | null;
};
export type MusicItem = {
  wikidataId?: string;
  discography?: ArtistRelease[] | null;
  area?: string | null;
  beginArea?: string | null;
  sortName?: string | null;
  edition?: MusicEdition;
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
export type MusicMedium = {
  position: number;
  format: string | null;
  tracks: { number: string; title: string; durationMs: number | null }[];
};
export type MusicEdition = {
  id: string;
  title: string;
  status: string | null;
  date: string | null;
  country: string | null;
  media: MusicMedium[];
  tracklistUnavailable: boolean;
};
