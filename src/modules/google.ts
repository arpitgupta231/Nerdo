import { cookies } from "next/headers";
import { destination } from "@/lib/return-route";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { webClient, configuration, cookieOptions } from "@/lib/supabase/client";

function appOrigin() {
  const value =
    process.env.APP_ORIGIN ??
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  const result = z.url().safeParse(value);
  if (!result.success) return null;
  const u = new URL(result.data);
  if (u.username || u.password || u.pathname !== "/" || u.search || u.hash)
    return null;
  return u.protocol === "https:" ||
    (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))
    ? u.origin
    : null;
}

export async function googleEnabled() {
  const config = configuration();
  if (!config || !appOrigin()) return false;
  try {
    const response = await fetch(new URL("/auth/v1/settings", config.url), {
      headers: { apikey: config.key },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      redirect: "error",
    });
    return response.ok && (await response.json()).external?.google === true;
  } catch {
    return false;
  }
}

export async function startGoogle(request: Request) {
  const origin = appOrigin();
  if (
    !origin ||
    request.headers.get("origin") !== origin ||
    !(await googleEnabled())
  )
    throw new ApiError(
      503,
      "unavailable",
      "Google sign-in is unavailable on this site.",
    );
  const { auth } = await webClient();
  const { data, error } = await auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: origin + "/auth/callback",
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url)
    throw new ApiError(503, "unavailable", "Could not start Google sign-in.");
  const target = destination(new URL(request.url).searchParams.get("returnTo"));
  (await cookies()).set("nerdo-return", target ?? "", {
    ...cookieOptions,
    maxAge: target ? 600 : 0,
  });
  return { url: data.url };
}

export async function finishGoogle(params: URLSearchParams) {
  const code = z.string().min(1).max(2048).safeParse(params.get("code"));
  if (
    params.has("error") ||
    params.getAll("code").length !== 1 ||
    !code.success
  )
    return false;
  try {
    const { auth } = await webClient();
    const { data, error } = await auth.exchangeCodeForSession(code.data);
    return !error && !!data.session;
  } catch {
    return false;
  }
}
