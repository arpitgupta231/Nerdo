import { endpoint, ApiError } from "@/lib/api/http";
import { coverMbid } from "@/modules/album-cover";
import { historicalAlbumRecord } from "@/lib/database";
import { historicalAlbum } from "@/modules/historical-album-contract";
export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const id = coverMbid.safeParse(params.get("id"));
  if (params.size !== 1 || !id.success)
    throw new ApiError(400, "invalid_request", "Choose one historical album.");
  return historicalAlbum.parse(await historicalAlbumRecord(id.data));
});
