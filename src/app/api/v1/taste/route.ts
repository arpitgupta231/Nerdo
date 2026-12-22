import { endpoint, ApiError } from "@/lib/api/http";
import { requireViewer } from "@/modules/viewer";
import { tasteFor } from "@/modules/taste-repository";

export const GET = endpoint(async (request) => {
  if (new URL(request.url).searchParams.size)
    throw new ApiError(400, "invalid_request", "Taste takes no parameters.");
  const user = await requireViewer(request);
  if (!user.profile)
    throw new ApiError(
      403,
      "onboarding_required",
      "Complete your profile first.",
    );
  return tasteFor(user.id);
});
