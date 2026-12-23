import { endpoint, ApiError, body } from "@/lib/api/http";
import { requireViewer } from "@/modules/viewer";
import { command } from "@/modules/feed-contract";
import { readFeed, changeFeed } from "@/modules/feed";
async function member(request: Request) {
  const viewer = await requireViewer(request);
  if (!viewer.profile)
    throw new ApiError(
      403,
      "onboarding_required",
      "Complete your profile first.",
    );
  return viewer.id;
}
export const GET = endpoint(async (request) =>
  readFeed(await member(request), new URL(request.url).searchParams),
);
export const POST = endpoint(async (request) => {
  if (new URL(request.url).search)
    throw new ApiError(400, "invalid_request", "Unexpected query.");
  return changeFeed(await member(request), await body(request, command));
});
