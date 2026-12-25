import { endpoint, ApiError } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { tasteFor } from "@/modules/taste-repository";

export const GET = endpoint(async (request) => {
  if (new URL(request.url).searchParams.size)
    throw new ApiError(400, "invalid_request", "Taste takes no parameters.");
  const user = await requireMember(request);
  return tasteFor(user.id);
});
