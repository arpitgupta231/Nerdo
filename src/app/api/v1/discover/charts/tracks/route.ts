import { endpoint } from "@/lib/api/http";
import { readTrackChart } from "@/modules/apple-charts";
export const GET = endpoint(async (request) =>
  readTrackChart(new URL(request.url).searchParams),
);
