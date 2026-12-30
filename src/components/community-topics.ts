import { Clapperboard, Disc3, Mic2, Tv, UsersRound } from "lucide-react";
import type { MediaKind } from "@/modules/discovery-contract";
import type { CommunityRecord } from "@/modules/community-contract";
export const topics = {
  movie: { name: "Movies", Icon: Clapperboard, tint: "text-ink bg-[#ffda91]" },
  tv: { name: "TV shows", Icon: Tv, tint: "text-ink bg-[#ffb69a]" },
  album: { name: "Albums", Icon: Disc3, tint: "text-ink bg-[#c8dcd5]" },
  artist: { name: "Artists", Icon: Mic2, tint: "text-ink bg-[#dacffa]" },
} satisfies Record<MediaKind, { name: string; Icon: typeof Tv; tint: string }>;

// Legacy icons are a media presentation map, not a community registry.
export function communityPresentation(
  slug: string,
  directory: readonly CommunityRecord[] = [],
) {
  const record = directory.find((item) => item.slug === slug);
  const legacy = Object.hasOwn(topics, slug)
    ? topics[slug as MediaKind]
    : undefined;
  const visual = record?.mediaKind ? topics[record.mediaKind] : legacy;
  return {
    name: record?.title ?? legacy?.name ?? slug,
    Icon: visual?.Icon ?? UsersRound,
    tint: visual?.tint ?? "text-primary-foreground bg-primary",
  };
}
