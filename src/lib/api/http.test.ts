import { describe, it, expect, vi } from "vitest";
import { endpoint, body } from "./http";
import { profileInput, registration } from "../../modules/validation";

const profile = { username: "reader", display_name: "Reader", bio: "" };
const handle = endpoint(async (request) => body(request, profileInput));
function send(
  payload: string,
  origin = "https://nerdo.test",
  content = "application/json",
) {
  return handle(
    new Request("https://nerdo.test/api/v1/me", {
      method: "PUT",
      headers: { origin, "Content-Type": content },
      body: payload,
    }),
  );
}

describe("request boundaries", () => {
  it("normalizes input and disables caching", async () => {
    const result = await send(
      JSON.stringify({ ...profile, display_name: " Reader " }),
    );
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(await result.json()).toEqual({ data: profile });
  });
  it.each([
    [JSON.stringify({ ...profile, id: "another-user" }), 400],
    [JSON.stringify({ ...profile, username: "UPPER" }), 400],
    [JSON.stringify({ ...profile, display_name: " " }), 400],
    ["{", 400],
    ["x".repeat(16385), 413],
  ] as const)("rejects invalid input %#", async (payload, status) => {
    expect((await send(payload)).status).toBe(status);
  });
  it("refuses cross-origin writes and non-JSON", async () => {
    expect((await send("{}", "https://other.test")).status).toBe(403);
    expect((await send("{}", undefined, "text/plain")).status).toBe(415);
  });
  it("does not expose internal failures", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await endpoint(async () => {
        throw Error("sensitive");
      })(new Request("https://nerdo.test"));
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain("sensitive");
    } finally {
      log.mockRestore();
    }
  });
  it("bounds passwords by UTF-8 byte count", () => {
    const valid = (password: string) =>
      registration.safeParse({ email: "test@example.org", password }).success;
    expect(valid("é".repeat(36))).toBe(true);
    expect(valid("é".repeat(37))).toBe(false);
  });
});
