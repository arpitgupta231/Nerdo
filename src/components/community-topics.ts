import { Clapperboard, Disc3, Mic2, Tv } from "lucide-react";
import type { Community } from "@/modules/discovery-contract";
export const topics = {
  movie: { name: "Movies", Icon: Clapperboard, tint: "bg-[#ffda91]" },
  tv: { name: "TV shows", Icon: Tv, tint: "bg-[#ffb69a]" },
  album: { name: "Albums", Icon: Disc3, tint: "bg-[#c8dcd5]" },
  artist: { name: "Artists", Icon: Mic2, tint: "bg-[#dacffa]" },
} satisfies Record<Community, { name: string; Icon: typeof Tv; tint: string }>;
