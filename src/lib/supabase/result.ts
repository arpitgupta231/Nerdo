import { ApiError } from "@/lib/api/http";

function check(error: unknown) {
  if (!error) return;
  const { status, name } = error as { status?: number; name?: string };
  if (status === 429)
    throw new ApiError(429, "rate_limited", "Try again later.");
  if (name === "AuthSessionMissingError") return;
  if (
    !status ||
    status >= 500 ||
    status === 408 ||
    name === "AuthRetryableFetchError"
  )
    throw new ApiError(503, "unavailable", "Authentication is unavailable.");
}

// Supabase may return an AuthError or reject on transport failure.
export async function authResult<T extends { error: unknown }>(
  operation: Promise<T>,
): Promise<T> {
  const result = await operation.catch((error: unknown) => {
    check(error);
    throw new ApiError(401, "unauthorized", "Sign in to continue.");
  });
  check(result.error);
  return result;
}
