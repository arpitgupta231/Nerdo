import { body, endpoint } from "@/lib/api/http";
import { requireViewer, updateProfile } from "@/modules/viewer";
import { profileInput } from "@/modules/validation";

export const GET = endpoint(requireViewer);
export const PUT = endpoint(async (request) =>
  updateProfile(request, await body(request, profileInput)),
);
