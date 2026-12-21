import { finishGoogle } from "@/modules/google";

export async function GET(request: Request) {
  const ok = await finishGoogle(new URL(request.url).searchParams);
  // Use only relative, fixed destinations. Profile resolves first-time onboarding.
  return new Response(null, {
    status: 303,
    headers: {
      Location: ok ? "/profile" : "/login?oauth=failed",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
