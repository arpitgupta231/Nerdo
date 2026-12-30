import { describe, it, expect, vi } from "vitest";
import { ApiError, endpoint, body } from "./http";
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
  it("accepts charset suffix and rejects invalid UTF-8, null body and cross-site fetch", async () => {
    expect(
      (
        await send(
          JSON.stringify(profile),
          "https://nerdo.test",
          "application/json; charset=utf-8",
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await handle(
          new Request("https://nerdo.test/api/v1/me", {
            method: "PUT",
            headers: {
              origin: "https://nerdo.test",
              "Content-Type": "application/json",
            },
            body: new Uint8Array([0xff, 0xfe]),
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handle(
          new Request("https://nerdo.test/api/v1/me", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handle(
          new Request("https://nerdo.test/api/v1/me", {
            method: "PUT",
            headers: {
              "sec-fetch-site": "cross-site",
              "Content-Type": "application/json",
            },
            body: "{}",
          }),
        )
      ).status,
    ).toBe(403);
  });
  it("maps unreadable request streams to 400 instead of 500", async () => {
    const broken = new ReadableStream({
      pull() {
        throw new Error("stream aborted");
      },
    });
    const response = await handle(
      new Request("https://nerdo.test/api/v1/me", {
        method: "PUT",
        headers: {
          origin: "https://nerdo.test",
          "Content-Type": "application/json",
        },
        body: broken,
        // @ts-expect-error Node Request requires duplex for stream bodies
        duplex: "half",
      }),
    );
    expect(response.status).toBe(400);
  });
  it("bounds passwords by UTF-8 byte count", () => {
    const valid = (password: string) =>
      registration.safeParse({ email: "test@example.org", password }).success;
    expect(valid("é".repeat(36))).toBe(true);
    expect(valid("é".repeat(37))).toBe(false);
  });
});

describe("retry hints", () => {
  it.each([429, 503])("emits bounded Retry-After for %i", async (status) => {
    const response = await endpoint(async () => {
      throw new ApiError(status, "unavailable", "Try again.", 2);
    })(new Request("https://nerdo.test"));
    expect(response.status).toBe(status);
    expect(response.headers.get("retry-after")).toBe("2");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      error: { code: "unavailable", message: "Try again." },
    });
  });

  it.each([undefined, 0, -1, 1.2, 86401, NaN, Infinity])(
    "omits an invalid Retry-After value %#",
    async (seconds) => {
      const response = await endpoint(async () => {
        throw new ApiError(429, "unavailable", "Try again.", seconds);
      })(new Request("https://nerdo.test"));
      expect(response.headers.has("retry-after")).toBe(false);
    },
  );

  it("does not advertise retries for an ordinary conflict", async () => {
    const response = await endpoint(async () => {
      throw new ApiError(409, "conflict", "Already exists.", 2);
    })(new Request("https://nerdo.test"));
    expect(response.headers.has("retry-after")).toBe(false);
  });
});
