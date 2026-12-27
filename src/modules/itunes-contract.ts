import { z } from "zod";

export const itunesKind = z.enum(["artist", "album"]);
export type ITunesKind = z.infer<typeof itunesKind>;

// Apple sends JSON numbers. Reject ambiguous or lossy IDs in both directions.
export const itunesId = z
  .string()
  .regex(/^[1-9]\d{0,15}$/)
  .refine((value) => Number.isSafeInteger(Number(value)));
export const itunesQuery = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[^\p{Cc}]+$/u);

type Summary = {
  provider: "itunes";
  id: string;
  name: string;
  genre: string | null;
  storeUrl: string | null;
};
export type ITunesArtist = Summary & { kind: "artist" };
export type ITunesAlbum = Summary & {
  kind: "album";
  artistId: string | null;
  artistCredit: string | null;
  releaseDate: string | null;
  trackCount: number | null;
  advisory: "explicit" | "cleaned" | "notExplicit" | null;
};
export type ITunesSong = {
  id: string;
  name: string;
  artistCredit: string | null;
  disc: number | null;
  number: number | null;
  durationMs: number | null;
};
export type ITunesItem = ITunesArtist | ITunesAlbum;
export type ITunesDetail =
  | (ITunesArtist & { releases: ITunesAlbum[] })
  | (ITunesAlbum & { songs: ITunesSong[] });
