import "server-only";
import { ApiError } from "@/lib/api/http";
import { identity } from "@/lib/supabase/client";

const supported = new Set(["image/jpeg", "image/png", "image/webp"]);
const maximumBytes = 2 * 1024 * 1024;

export async function readOwnAvatar(request: Request): Promise<Blob> {
  const { user, client } = await identity(request);
  // Never take the owner or storage path from the request or user metadata.
  const { data, error } = await client.storage
    .from("avatars")
    .download(user.id + "/avatar")
    .catch(() => {
      throw new ApiError(503, "unavailable", "Profile photo is unavailable.");
    });
  if (error || !data) {
    if (error?.status === 429)
      throw new ApiError(429, "rate_limited", "Try again later.");
    if (
      error?.status === 404 ||
      error?.statusCode === "404" ||
      error?.statusCode === "NoSuchKey" ||
      !error
    )
      throw new ApiError(404, "not_found", "No profile photo.");
    throw new ApiError(503, "unavailable", "Profile photo is unavailable.");
  }
  if (!supported.has(data.type) || !data.size || data.size > maximumBytes)
    throw new ApiError(404, "not_found", "No supported profile photo.");
  return data;
}
