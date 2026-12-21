import { ApiError, unauthorized } from "@/lib/api/http";
import { webClient } from "@/lib/supabase/client";
import type { AuthError } from "@supabase/supabase-js";

function check(error: AuthError | null) {
  if (error?.status === 429)
    throw new ApiError(429, "rate_limited", "Try again later.");
  if (error && (!error.status || error.status >= 500))
    throw new ApiError(503, "unavailable", "Authentication is unavailable.");
}

export async function authenticate(
  mode: "login" | "signup",
  credentials: { email: string; password: string },
) {
  const { auth } = await webClient();
  const { data, error } =
    mode === "login"
      ? await auth.signInWithPassword(credentials)
      : await auth.signUp(credentials);
  check(error);
  if (error) {
    if (mode === "login")
      throw new ApiError(
        401,
        "login_failed",
        "Check your credentials and confirm your email.",
      );
    if (error.code === "user_already_exists") return { authenticated: false };
    throw new ApiError(
      400,
      "signup_failed",
      "Unable to register with these details.",
    );
  }
  return { authenticated: !!data.session };
}

export async function logout() {
  const { auth } = await webClient();
  const { error } = await auth.signOut({ scope: "local" });
  check(error);
  if (error) throw unauthorized();
  return { authenticated: false };
}
