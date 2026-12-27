import { z } from "zod";
import { decimalCatalogId } from "./catalog-identity";
import { mbid, wikidataId } from "./music-contract";

// Exclude the nil and max UUID sentinels accepted by the general UUID parser.
export const coverMbid = mbid.refine((id) => !/^[0-]+$|^[f-]+$/.test(id));
export type CoverCandidate = {
  collectionId: string;
  itemId: string;
  kind: "release" | "release-group";
  mbid: string;
};

// Only a separately reviewed, file-specific permission can authorize display.
// A group review must also identify the actual release holding the image.
const permission = z
  .strictObject({
    collectionId: decimalCatalogId,
    itemId: wikidataId,
    kind: z.enum(["release", "release-group"]),
    mbid: coverMbid,
    releaseId: coverMbid,
    imageId: z.string().regex(/^[1-9]\d{0,19}$/),
    use: z.literal("nerdo-album-detail"),
    credit: z
      .string()
      .trim()
      .min(1)
      .max(250)
      .regex(/^[^<>\p{Cc}\p{Bidi_Control}]+$/u),
    terms: z.url({ protocol: /^https$/ }).refine((value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password;
    }),
  })
  .refine((review) =>
    review.kind === "release"
      ? review.releaseId === review.mbid
      : review.releaseId !== review.mbid,
  )
  .brand<"ReviewedAlbumCover">();
type CoverPermission = z.input<typeof permission>;
export type ReviewedAlbumCover = z.output<typeof permission>;
// Only add public attribution data after independent linkage and rights review.
// Neither Wikidata nor an archive edit approval can populate this list.
const reviewedCovers: readonly CoverPermission[] = [];

export function permittedCover(
  candidate?: CoverCandidate,
  reviews: readonly CoverPermission[] = reviewedCovers,
) {
  if (!candidate) return null;
  const matches = reviews.filter(
    (entry) =>
      entry.collectionId === candidate.collectionId &&
      entry.itemId === candidate.itemId &&
      entry.kind === candidate.kind &&
      entry.mbid === candidate.mbid,
  );
  if (matches.length !== 1) return null;
  return permission.safeParse(matches[0]).data ?? null;
}
