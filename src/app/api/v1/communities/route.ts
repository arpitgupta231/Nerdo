import { ApiError, endpoint } from "@/lib/api/http";
import { communitySearch } from "@/modules/community-contract";
import { communityRegistryFor } from "@/modules/community-repository";
import { requireMember } from "@/modules/viewer";

export const GET = endpoint(async (request) => {
  const viewer = await requireMember(request);
  const params = new URL(request.url).searchParams;
  const parsed = communitySearch.safeParse(Object.fromEntries(params));
  if (
    !parsed.success ||
    [...params.keys()].some((key) => params.getAll(key).length !== 1)
  )
    throw new ApiError(400, "invalid_request", "Invalid community search.");
  return communityRegistryFor(viewer.id, parsed.data.q);
});
