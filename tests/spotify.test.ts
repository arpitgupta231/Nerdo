import { it, expect, vi, afterEach } from "vitest";
import { GET, POST } from "@/app/spotify/local/route";
import { destination } from "@/lib/return-route";
import { origin } from "@/modules/spotify";
const auth = vi.hoisted(() => ({ session: "first", member: true }));
vi.mock("@/lib/supabase/client", () => ({
  webClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: { claims: { session_id: auth.session, sub: "member" } },
      }),
      getUser: async () => ({ data: { user: { id: "member" } } }),
    },
  }),
}));
vi.mock("@/modules/profile-repository", () => ({
  findProfile: async () => auth.member,
}));
const url = origin + "/spotify/local";
const headers = { host: new URL(origin).host, origin };
const post = (action: string, h = headers) =>
  POST(new Request(url + "?action=" + action, { method: "POST", headers: h }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  auth.session = "first";
  auth.member = true;
});
it("fails closed outside configured loopback member sessions", async () => {
  vi.stubEnv("SPOTIFY_CLIENT_ID", "fixture");
  expect((await post("connect")).status).toBe(404);
  vi.stubEnv("NODE_ENV", "development");
  expect(
    (await post("connect", { ...headers, host: "localhost:3000" })).status,
  ).toBe(404);
  expect(
    (await post("connect", { ...headers, origin: "https://example.org" }))
      .status,
  ).toBe(403);
  auth.member = false;
  expect((await post("connect")).status).toBe(401);
  vi.stubEnv("SPOTIFY_CLIENT_ID", "");
  expect((await post("connect")).status).toBe(404);
});
it("binds PKCE to one session, consumes state once and disconnects", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SPOTIFY_CLIENT_ID", "fixture");
  const scope = "user-read-recently-played";
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        access_token: "fixture",
        token_type: "Bearer",
        expires_in: 3600,
        scope,
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        items: [
          {
            track: { name: "Song", id: "abc", artists: [{ name: "Band" }] },
            played_at: "omit",
          },
        ],
      }),
    );
  vi.stubGlobal("fetch", f);
  const location = new URL((await post("connect")).headers.get("location")!);
  expect(location.origin).toBe("https://accounts.spotify.com");
  const q = location.searchParams;
  expect(q.get("redirect_uri")).toBe(url);
  expect(q.get("scope")).toBe(scope);
  expect(q.get("code_challenge_method")).toBe("S256");
  const callback = (state = q.get("state")) =>
    GET(new Request(url + "?state=" + state + "&code=example", { headers }));
  auth.session = "second";
  expect((await callback()).headers.get("location")).toContain("failed");
  auth.session = "first";
  await callback("wrong");
  expect(f).not.toHaveBeenCalled();
  expect((await callback()).headers.get("location")).toBe("/spotify");
  expect((await callback()).headers.get("location")).toContain("failed");
  expect(f).toHaveBeenCalledTimes(1);
  expect(String(f.mock.calls[0][1].body)).toContain("code_verifier=");
  expect(await (await post("recent")).json()).toEqual([
    { name: "Song", artist: "Band", id: "abc" },
  ]);
  expect(f.mock.calls[1][0]).toBe(
    "https://api.spotify.com/v1/me/player/recently-played?limit=10",
  );
  expect((await post("disconnect")).headers.get("location")).toBe(
    "/spotify?disconnected=1",
  );
  expect((await post("recent")).status).toBe(401);
  expect(f).toHaveBeenCalledTimes(2);
});

it("allows only the private page as a login return", () => {
  expect(destination("/spotify")).toBe("/spotify");
  expect(destination("/spotify/local")).toBeUndefined();
  expect(destination("/spotify?code=example")).toBeUndefined();
});
it("handles declined consent without exchanging a code", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SPOTIFY_CLIENT_ID", "fixture");
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  const q = new URL((await post("connect")).headers.get("location")!)
    .searchParams;
  const r = await GET(
    new Request(url + "?error=access_denied&state=" + q.get("state"), {
      headers,
    }),
  );
  expect(r.headers.get("location")).toBe("/spotify?failed=denied");
  expect(f).not.toHaveBeenCalled();
  expect((await post("recent")).status).toBe(401);
});
it("retains access during an outage but drops a revoked session", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SPOTIFY_CLIENT_ID", "fixture");
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        access_token: "fixture",
        token_type: "Bearer",
        expires_in: 3600,
        scope: "user-read-recently-played",
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", f);
  const q = new URL((await post("connect")).headers.get("location")!)
    .searchParams;
  await GET(
    new Request(url + "?code=example&state=" + q.get("state"), { headers }),
  );
  expect((await post("recent")).status).toBe(503);
  expect((await post("recent")).status).toBe(401);
  expect((await post("recent")).status).toBe(401);
  expect(f).toHaveBeenCalledTimes(3);
});
