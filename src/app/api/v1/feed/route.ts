import { endpoint, ApiError, body } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { command, feedQuery } from "@/modules/feed-contract";
import { readFeed, changeFeed } from "@/modules/feed";

export const GET = endpoint(async (request) => {
  const viewer = await requireMember(request);
  const params = new URL(request.url).searchParams;
  const parsed = feedQuery.safeParse(Object.fromEntries(params));
  if (!parsed.success || new Set(params.keys()).size !== params.size)
    throw new ApiError(
      400,
      "invalid_request",
      "Check the feed filters and cursor.",
    );
  return readFeed(viewer.id, parsed.data);
});
export const POST = endpoint(async (request) => {
  if (new URL(request.url).search)
    throw new ApiError(400, "invalid_request", "Unexpected query.");
  const viewer = await requireMember(request);
  return changeFeed(viewer.id, await body(request, command));
});
