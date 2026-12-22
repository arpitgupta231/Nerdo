import { it, expect, vi } from "vitest";
import { identity } from "./client";
const getUser = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser } }),
}));
vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ url: "https://example.invalid", key: "test" }),
}));
const call = () =>
  identity(
    new Request("https://example.invalid", {
      headers: { Authorization: "Bearer invalid" },
    }),
  );
it.each([
  [400, 401],
  [401, 401],
  [403, 401],
  [429, 429],
  [408, 503],
  [0, 503],
  [502, 503],
])("maps Supabase %i to %i", async (status, expected) => {
  getUser.mockResolvedValueOnce({ data: { user: null }, error: { status } });
  await expect(call()).rejects.toMatchObject({ status: expected });
});
it("separates missing sessions from network failures", async () => {
  for (const error of [null, { name: "AuthSessionMissingError" }]) {
    getUser.mockResolvedValueOnce({ data: { user: null }, error });
    await expect(call()).rejects.toMatchObject({ status: 401 });
  }
  getUser.mockRejectedValueOnce(new TypeError("fetch failed"));
  await expect(call()).rejects.toMatchObject({ status: 503 });
});
