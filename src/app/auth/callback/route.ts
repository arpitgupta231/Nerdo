import { cookies } from "next/headers";
import { via } from "@/lib/return-route";
import { cookieOptions } from "@/lib/supabase/client";
import { finishGoogle } from "@/modules/google";

export async function GET(request: Request) {
  const ok = await finishGoogle(new URL(request.url).searchParams);
  const jar = await cookies();
  const target = jar.getAll().find((c) => c.name === "nerdo-return")?.value;
  jar.set("nerdo-return", "", { ...cookieOptions, maxAge: 0 });
  return new Response(null, {
    status: 303,
    headers: {
      Location: ok ? via("/profile", target) : "/login?oauth=failed",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
