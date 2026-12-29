import "server-only";
import { z } from "zod";
import { itunesId, type ITunesKind } from "@/modules/itunes-contract";
import { mbid, wikidataId, type MusicKind } from "@/modules/music-contract";

// Redis is a separate trust boundary. Validate the normalized public DTO
// in both directions. New fields must be explicitly approved for retention.
const label = z.string().min(1).max(2000);
const text = label.nullable();
const number = z.number().int().positive().nullable();

export function storeLink(value: unknown, kind: ITunesKind, id: string) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  const path = /^\/us\/(artist|album)\/[^/]+\/([1-9]\d*)$/.exec(url.pathname);
  if (
    url.origin !== "https://music.apple.com" ||
    url.username ||
    url.password ||
    path?.[1] !== kind ||
    path[2] !== id
  )
    return null;
  return url.origin + url.pathname;
}

const apple = {
  provider: z.literal("itunes"),
  id: itunesId,
  name: label,
  genre: text,
  storeUrl: text,
};
const artist = z.strictObject({ ...apple, kind: z.literal("artist") });
const album = z.strictObject({
  ...apple,
  kind: z.literal("album"),
  artistId: itunesId.nullable(),
  artistCredit: text,
  releaseDate: z.iso.date().nullable(),
  trackCount: number,
  advisory: z.enum(["explicit", "cleaned", "notExplicit"]).nullable(),
});
const song = z.strictObject({
  id: itunesId,
  name: label,
  artistCredit: text,
  disc: number,
  number,
  durationMs: number,
});
function validLink(item: z.infer<typeof artist> | z.infer<typeof album>) {
  return item.storeUrl === storeLink(item.storeUrl, item.kind, item.id);
}
export function itunesSearch(kind: ITunesKind, limit: number) {
  return z
    .array(
      kind === "artist" ? artist.refine(validLink) : album.refine(validLink),
    )
    .min(1)
    .max(limit);
}
const artistPage = artist
  .extend({
    releases: z.array(album.refine(validLink)).min(1).max(25),
  })
  .refine((row) =>
    row.releases.every((release) => release.artistId === row.id),
  );
const albumPage = album
  .extend({
    songs: z.array(song).min(1).max(200),
  })
  .refine(
    (row) => row.trackCount === null || row.trackCount === row.songs.length,
  );
export function itunesDetail(kind: ITunesKind, id: string) {
  const matches = (row: z.infer<typeof artist> | z.infer<typeof album>) =>
    row.id === id && validLink(row);
  return kind === "artist"
    ? artistPage.refine(matches)
    : albumPage.refine(matches);
}

const date = z
  .string()
  .regex(/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/)
  .nullable();
const country = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .nullable();
const summary = z.strictObject({
  provider: z.literal("musicbrainz"),
  id: mbid,
  kind: z.enum(["artist", "release-group"]),
  name: label,
  country,
  type: text,
  firstReleaseDate: date,
  artistCredit: text,
  disambiguation: text,
});
const group = z.strictObject({
  id: mbid,
  title: label,
  type: z.enum(["Album", "EP", "Single"]),
  firstReleaseDate: date,
});
const medium = z.strictObject({
  position: z.number().int().positive(),
  format: text,
  tracks: z
    .array(
      z.strictObject({
        number: label.max(40),
        title: label,
        durationMs: number,
      }),
    )
    .min(1)
    .max(500),
});
const mbArtist = summary.extend({
  kind: z.literal("artist"),
  area: text,
  beginArea: text,
  sortName: text,
  wikidataId: wikidataId.optional(),
  discography: z.array(group).min(1).max(25),
});
const mbAlbum = summary.extend({
  kind: z.literal("release-group"),
  wikidataId: wikidataId.optional(),
  edition: z.strictObject({
    id: mbid,
    title: label,
    status: text,
    date,
    country,
    tracklistUnavailable: z.literal(false),
    media: z.array(medium).min(1).max(100),
  }),
});
export function mbSearch(kind: MusicKind, limit: number) {
  return z
    .array(summary.refine((row) => row.kind === kind))
    .min(1)
    .max(limit);
}
export function mbDetail(kind: MusicKind, id: string) {
  // Merged MBIDs can resolve successfully, but must not freeze an alias here.
  return kind === "artist"
    ? mbArtist.refine((row) => row.id === id)
    : mbAlbum.refine((row) => row.id === id);
}
