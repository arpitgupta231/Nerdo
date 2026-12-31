import { endpoint } from "@/lib/api/http";
import { readLastfmChart } from "@/modules/lastfm-charts";

export const GET = endpoint(async (request) =>
  readLastfmChart("artists", new URL(request.url).searchParams),
);
