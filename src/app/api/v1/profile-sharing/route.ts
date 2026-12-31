import { z } from "zod";
import { ApiError, body, endpoint } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import {
  profileSharingFor,
  setProfileSharing,
} from "@/modules/profile-overview";

const command = z.strictObject({ shared: z.boolean() });
function noQuery(request: Request) {
  if (new URL(request.url).search)
    throw new ApiError(400, "invalid_request", "Unexpected query.");
}
export const GET = endpoint(async (request) => {
  noQuery(request);
  const viewer = await requireMember(request);
  return { shared: await profileSharingFor(viewer.id) };
});
export const POST = endpoint(async (request) => {
  noQuery(request);
  const viewer = await requireMember(request);
  const { shared } = await body(request, command);
  return setProfileSharing(viewer.id, shared);
});
