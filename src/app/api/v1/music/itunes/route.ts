import { endpoint } from "@/lib/api/http";
import { readITunesCatalog } from "@/modules/itunes-catalog";

export const GET = endpoint((request) =>
  readITunesCatalog(new URL(request.url).searchParams),
);
