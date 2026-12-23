import { endpoint } from "@/lib/api/http";
import { readMusicCatalog } from "@/modules/music-catalog";

export const GET = endpoint((request) =>
  readMusicCatalog(new URL(request.url).searchParams),
);
