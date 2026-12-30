import { endpoint, ApiError } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { normalizePeopleQuery } from "@/modules/people-contract";
import { searchPeople } from "@/modules/people";

export const GET = endpoint(async (request) => {
  const viewer = await requireMember(request);
  const params = new URL(request.url).searchParams;
  const query = normalizePeopleQuery(params.get("q") ?? "");
  if (params.size !== 1 || !query)
    throw new ApiError(
      400,
      "invalid_request",
      "Enter a handle using letters, numbers or underscores.",
    );
  return searchPeople(viewer.id, query);
});
