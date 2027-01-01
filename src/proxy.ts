import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configuration, cookieOptions } from "@/lib/supabase/client";

export async function proxy(request: NextRequest) {
  const env = configuration();
  if (!env) return NextResponse.next();
  let response = NextResponse.next({ request });
  const db = createServerClient(env.url, env.key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values)
          response.cookies.set(name, value, options);
      },
    },
  });
  await db.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/login",
    "/signup",
    "/onboarding",
    "/profile/:path*",
    "/library/:path*",
    "/taste",
    "/u/:path*",
    "/spotify",
    "/feed",
    "/communities",
  ],
};
