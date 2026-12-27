import { z } from "zod";

// Providers send JSON numbers. Keep canonical decimal strings at the boundary
// and never treat them as Nerdo title UUIDs or historical MusicBrainz IDs.
export const decimalCatalogId = z
  .string()
  .regex(/^[1-9]\d{0,15}$/)
  .refine((value) => Number.isSafeInteger(Number(value)));

export const screenKind = z.enum(["movie", "tv"]);
export const editionKind = z.enum(["artist", "album"]);
export const catalogSource = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("tmdb"),
    kind: screenKind,
    id: decimalCatalogId,
  }),
  z.object({
    provider: z.literal("itunes"),
    kind: editionKind,
    id: decimalCatalogId,
  }),
]);
export type CatalogSource = z.output<typeof catalogSource>;
