import type { editionKind } from "./catalog-identity";
import type { z } from "zod";

// An album here is a particular edition. A historical release group cannot
// implement this contract without resolving the edition first.
export type EditionKind = z.infer<typeof editionKind>;
type Summary<P extends string> = {
  provider: P;
  id: string;
  name: string;
  genre: string | null;
  storeUrl: string | null;
};
export type RecordingArtist<P extends string> = Summary<P> & { kind: "artist" };
export type AlbumEdition<P extends string> = Summary<P> & {
  kind: "album";
  artistId: string | null;
  artistCredit: string | null;
  releaseDate: string | null;
  trackCount: number | null;
  advisory: "explicit" | "cleaned" | "notExplicit" | null;
};
export type EditionTrack = {
  id: string;
  name: string;
  artistCredit: string | null;
  disc: number | null;
  number: number | null;
  durationMs: number | null;
};
export type EditionItem<P extends string> =
  RecordingArtist<P> | AlbumEdition<P>;
export type EditionDetail<P extends string> =
  | (RecordingArtist<P> & { releases: AlbumEdition<P>[] })
  | (AlbumEdition<P> & { songs: EditionTrack[] });

export interface EditionProvider<P extends string> {
  search(
    kind: EditionKind,
    q: string,
    limit: number,
  ): Promise<EditionItem<P>[]>;
  lookup(kind: EditionKind, id: string): Promise<EditionDetail<P>>;
}

export class EditionError extends Error {
  constructor(
    readonly reason: "missing" | "invalid" | "limited" | "unavailable",
    readonly retryAfter?: number,
  ) {
    super(reason);
  }
}
