import { mbid } from "@/modules/music-contract";
import type { ReviewedAlbumCover } from "@/modules/album-cover";

const archive = "https://coverartarchive.org/";
export type CoverSource = {
  kind: "release" | "release-group";
  src: string;
  rights?: { credit: string; terms: string };
};

// Unreviewed historical covers are local-development-only. Hosted builds
// cannot infer protection status from an environment name.
export function historicalCovers(
  groupId: string,
  editionId?: string,
  runtime: string | undefined = process.env.NODE_ENV,
): CoverSource[] {
  if (runtime !== "development") return [];
  const release = mbid.safeParse(editionId).data;
  const group = mbid.safeParse(groupId).data;
  const sources: CoverSource[] = [];
  if (release)
    sources.push({
      kind: "release",
      src: archive + "release/" + release + "/front-250",
    });
  if (group)
    sources.push({
      kind: "release-group",
      src: archive + "release-group/" + group + "/front-250",
    });
  return sources;
}

// /front can change. A reviewed store cover must stay pinned to one CAA file,
// even for a group whose representative art comes from a particular release.
export function storeCovers(review: ReviewedAlbumCover | null): CoverSource[] {
  if (!review) return [];
  return [
    {
      kind: review.kind,
      src:
        archive +
        "release/" +
        review.releaseId +
        "/" +
        review.imageId +
        "-250.jpg",
      rights: { credit: review.credit, terms: review.terms },
    },
  ];
}
