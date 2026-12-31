import type { CommunityRecord } from "@/modules/community-contract";

export function communityFixture(
  slug: string,
  title: string,
  description = title,
  mediaKind: CommunityRecord["mediaKind"] = null,
): CommunityRecord {
  return {
    id: "51000000-0000-4000-8000-000000000001",
    slug,
    title,
    description,
    mediaKind,
    rules: ["Stay on topic.", "Respect other members."],
    createdAt: "2026-12-31T00:00:00.000Z",
    updatedAt: "2026-12-31T00:00:00.000Z",
  };
}

export const registryFixture = [
  communityFixture(
    "movie",
    "Movies",
    "Discuss films and movie reviews.",
    "movie",
  ),
  communityFixture(
    "tv",
    "TV shows",
    "Talk about television and TV series.",
    "tv",
  ),
  communityFixture(
    "album",
    "Albums",
    "Full-length releases, records and reviews.",
    "album",
  ),
  communityFixture("artist", "Artists", "Discuss bands and artists.", "artist"),
];
