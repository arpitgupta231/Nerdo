import { endpoint } from "@/lib/api/http";
import { readPublicITunesCatalog } from "@/modules/itunes-catalog";

export const GET = endpoint((request) =>
  readPublicITunesCatalog(new URL(request.url).searchParams),
);
