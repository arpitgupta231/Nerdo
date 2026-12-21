import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "@/lib/env";
import { ApiError, unauthorized } from "@/lib/api/http";

export function configuration() {
  try {
    return getSupabaseEnv();
  } catch {
    return null;
  }
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;

export async function webClient(readonly = false) {
  const config = configuration();
  if (!config)
    throw new ApiError(503, "unavailable", "Authentication is unavailable.");
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        // Proxy persists refreshes for read-only Server Components.
        if (!readonly)
          for (const { name, value, options } of values)
            jar.set(name, value, options);
      },
    },
  });
}

export async function identity(request?: Request) {
  const auth = request?.headers.get("authorization");
  const token = auth?.match(/^Bearer (\S+)$/i)?.[1];
  if (auth != null && !token) throw unauthorized();
  const config = configuration();
  if (!config)
    throw new ApiError(503, "unavailable", "Authentication is unavailable.");
  const db = token
    ? createClient(config.url, config.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { headers: { Authorization: "Bearer " + token } },
      })
    : await webClient(!request);
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  if (error && (error.status ?? 0) >= 500)
    throw new ApiError(503, "unavailable", "Authentication is unavailable.");
  if (error || !user || user.is_anonymous) throw unauthorized();
  return { db, user };
}
