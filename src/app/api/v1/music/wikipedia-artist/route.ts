import { ApiError, endpoint } from "@/lib/api/http";
import { itunesId } from "@/modules/itunes-contract";
import { readWikipediaArtist } from "@/modules/wikipedia";
export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const id = itunesId.safeParse(params.get("id"));
  if (params.size !== 1 || !id.success)
    throw new ApiError(400, "invalid_request", "Choose one iTunes artist ID.");
  return readWikipediaArtist(id.data);
});
