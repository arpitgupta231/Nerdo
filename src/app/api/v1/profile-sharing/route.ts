import { z } from "zod";
import { body, endpoint, noQuery } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import {
  profileSharingFor,
  setProfileSharing,
} from "@/modules/profile-overview";

const command = z.strictObject({ shared: z.boolean() });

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
