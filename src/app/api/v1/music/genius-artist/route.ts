import { ApiError, endpoint } from "@/lib/api/http";
import { itunesId } from "@/modules/itunes-contract";
import { geniusArtist } from "@/providers/genius";
export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const id = itunesId.safeParse(params.get("id"));
  if (params.size !== 1 || !id.success)
    throw new ApiError(400, "invalid_request", "Choose one iTunes artist ID.");
  return geniusArtist(id.data);
});
