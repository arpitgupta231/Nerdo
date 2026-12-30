import { endpoint, ApiError } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { relatedPostsQuery } from "@/modules/related-posts-contract";
import { relatedPosts } from "@/modules/related-posts-repository";

export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const query = relatedPostsQuery.safeParse(Object.fromEntries(params));
  if (!query.success || new Set(params.keys()).size !== params.size)
    throw new ApiError(400, "invalid_request", "Check the media identity.");

  try {
    const viewer = await requireMember(request);
    return await relatedPosts(viewer.id, query.data);
  } catch (error) {
    // A public catalogue page need not render a separate social sign-in gate.
    if (
      error instanceof ApiError &&
      (error.status === 401 ||
        (error.status === 403 && error.code === "onboarding_required"))
    )
      return { posts: [] };
    throw error;
  }
});
