import { ApiError } from "@/lib/api/http";
import { readOwnAvatar } from "@/modules/avatar";

export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const avatar = await readOwnAvatar(request);
    return new Response(avatar, {
      headers: { ...headers, "Content-Type": avatar.type },
    });
  } catch (error) {
    const { status, code, message } =
      error instanceof ApiError
        ? error
        : new ApiError(503, "unavailable", "Profile photo is unavailable.");
    return Response.json({ error: { code, message } }, { status, headers });
  }
}
