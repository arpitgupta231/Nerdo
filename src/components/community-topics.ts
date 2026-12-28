import { Clapperboard, Disc3, Mic2, Tv } from "lucide-react";
import type { Community } from "@/modules/discovery-contract";
export const topics = {
  movie: { name: "Movies", Icon: Clapperboard, tint: "text-ink bg-[#ffda91]" },
  tv: { name: "TV shows", Icon: Tv, tint: "text-ink bg-[#ffb69a]" },
  album: { name: "Albums", Icon: Disc3, tint: "text-ink bg-[#c8dcd5]" },
  artist: { name: "Artists", Icon: Mic2, tint: "text-ink bg-[#dacffa]" },
} satisfies Record<Community, { name: string; Icon: typeof Tv; tint: string }>;
