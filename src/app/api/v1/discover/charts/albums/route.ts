import { endpoint } from "@/lib/api/http";
import { readAlbumChart } from "@/modules/apple-charts";
export const GET = endpoint(async (request) =>
  readAlbumChart(new URL(request.url).searchParams),
);
