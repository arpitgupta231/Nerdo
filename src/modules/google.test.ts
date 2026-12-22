import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/auth/google/route";
import { GET } from "@/app/auth/callback/route";
const origin = "http://localhost:3000";
const { jar } = vi.hoisted(() => ({ jar: new Map<string, string>() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));
function start(site = origin, query = "") {
  return POST(
    new Request(origin + "/api/v1/auth/google" + query, {
      method: "POST",
      headers: { origin: site },
    }),
  );
}
beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("SUPABASE_URL", "https://nerdo.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ external: { google: true } })),
  );
});
afterEach(() => {
  jar.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("starts Google with a PKCE cookie and exact callback", async () => {
  const r = await start();
  expect(r.status).toBe(200);
  const url = new URL((await r.json()).data.url);
  expect(url.origin).toBe("https://nerdo.supabase.co");
  expect(url.searchParams.get("provider")).toBe("google");
  expect(url.searchParams.get("redirect_to")).toBe(origin + "/auth/callback");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  expect([...jar.keys()].some((k) => k.includes("code-verifier"))).toBe(true);
});
it("rejects cross-site initiation", async () => {
  expect((await start("https://other.test")).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
it("does not initiate OAuth when disabled", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ external: { google: false } }),
  );
  expect((await start()).status).toBe(503);
  expect(jar.size).toBe(0);
});
it.each(["error=access_denied", "code=a&code=b", "next=https://other.test"])(
  "handles callback failure %s safely",
  async (query) => {
    const r = await GET(new Request(origin + "/auth/callback?" + query));
    expect(r.headers.get("location")).toBe("/login?oauth=failed");
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(fetch).not.toHaveBeenCalled();
  },
);
it("exchanges the code with the stored verifier and ignores redirect overrides", async () => {
  await start(origin, "?returnTo=%2Ftaste");
  let exchanged = false;
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      exchanged =
        String(input).includes("/auth/v1/token?grant_type=pkce") &&
        body.auth_code === "example" &&
        !!body.code_verifier;
      return Response.json({
        access_token: "test",
        refresh_token: "test",
        expires_in: 3600,
        token_type: "bearer",
        user: { id: "test" },
      });
    },
  );
  const r = await GET(
    new Request(origin + "/auth/callback?code=example&next=https://other.test"),
  );
  expect(exchanged).toBe(true);
  expect(r.headers.get("location")).toBe("/profile?returnTo=%2Ftaste");
  expect(jar.get("nerdo-return")).toBe("");
  expect(jar.has("sb-nerdo-auth-token")).toBe(true);
});
