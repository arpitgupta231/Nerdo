import { z } from "zod";
import { decimalCatalogId, editionKind } from "./catalog-identity";
import type {
  AlbumEdition,
  RecordingArtist,
  EditionItem,
  EditionDetail,
  EditionKind,
} from "./edition-contract";

export const itunesKind = editionKind;
export type ITunesKind = EditionKind;

export const itunesId = decimalCatalogId;
export const itunesQuery = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[^\p{Cc}]+$/u);

export type ITunesArtist = RecordingArtist<"itunes">;
export type ITunesAlbum = AlbumEdition<"itunes">;
export type ITunesItem = EditionItem<"itunes">;
export type ITunesDetail = EditionDetail<"itunes">;
