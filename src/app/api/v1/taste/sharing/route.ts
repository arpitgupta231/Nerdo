import { z } from "zod";
import { body, endpoint, noQuery } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { setTasteSharing } from "@/modules/taste-sharing-repository";

const command = z.strictObject({ shared: z.boolean() });
export const POST = endpoint(async (request) => {
  noQuery(request);
  const viewer = await requireMember(request);
  const { shared } = await body(request, command);
  return setTasteSharing(viewer.id, shared);
});
