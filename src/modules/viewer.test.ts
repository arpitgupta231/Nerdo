import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { GET, PUT } from "@/app/api/v1/me/route";

const url = "https://nerdo.test/api/v1/me";
const profile = { username: "reader", display_name: "Reader", bio: "" };
const headers = {
  authorization: "Bearer mobile-session",
  "content-type": "application/json",
};
const id = "48a31b75-4bc4-437c-af21-472a3013b118";
const requests: Request[] = [];

beforeEach(() => {
  repository.findProfile.mockResolvedValue(null);
  repository.saveProfile.mockResolvedValue({ ...profile, id });
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example");
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      requests.push(req);
      if (new URL(req.url).pathname === "/auth/v1/user")
        return Response.json({ id, email: "reader@example.org" });
      return Response.json(req.method === "GET" ? [] : { ...profile, id });
    },
  );
});

afterEach(() => {
  requests.length = 0;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("rejects malformed authorization instead of falling back to cookies", async () => {
  const response = await GET(
    new Request(url, { headers: { authorization: "Basic invalid" } }),
  );
  expect(response.status).toBe(401);
  expect(requests).toHaveLength(0);
});

it("keeps the bearer identity for auth and profile lookup", async () => {
  const response = await GET(new Request(url, { headers }));
  expect(await response.json()).toEqual({
    data: { id, email: "reader@example.org", profile: null },
  });
  expect(requests).toHaveLength(1);
  for (const req of requests)
    expect(req.headers.get("authorization")).toBe(headers.authorization);
  expect(repository.findProfile).toHaveBeenCalledWith(id);
});

it("assigns ownership using the verified identity", async () => {
  const response = await PUT(
    new Request(url, { headers, method: "PUT", body: JSON.stringify(profile) }),
  );
  expect(response.status).toBe(200);
  expect(repository.saveProfile).toHaveBeenCalledWith(id, profile);
});
const repository = vi.hoisted(() => ({
  findProfile: vi.fn(),
  saveProfile: vi.fn(),
}));
vi.mock("./profile-repository", () => repository);
