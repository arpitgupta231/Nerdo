import { ApiError, unauthorized } from "@/lib/api/http";
import { webClient } from "@/lib/supabase/client";
import { authResult } from "@/lib/supabase/result";
export async function authenticate(
  mode: "login" | "signup",
  credentials: { email: string; password: string },
) {
  const { auth } = await webClient();
  const { data, error } = await authResult(
    mode === "login"
      ? auth.signInWithPassword(credentials)
      : auth.signUp(credentials),
  );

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
  const { error } = await authResult(auth.signOut({ scope: "local" }));

  if (error) throw unauthorized();
  return { authenticated: false };
}
