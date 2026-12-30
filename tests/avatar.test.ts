import { beforeEach, describe, expect, it, vi } from "vitest";
import { identity } from "@/lib/supabase/client";
import { unauthorized } from "@/lib/api/http";
import { GET } from "@/app/api/v1/me/avatar/route";

vi.mock("@/lib/supabase/client", () => ({ identity: vi.fn() }));
const uid = "10000000-0000-4000-8000-000000000001";
const download = vi.fn();
const from = vi.fn(() => ({ download }));
const request = new Request(
  "https://nerdo.example/api/v1/me/avatar?owner=other&path=other/avatar",
);
function responseHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("cross-origin-resource-policy")).toBe(
    "same-origin",
  );
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(identity).mockResolvedValue({
    user: { id: uid },
    client: { storage: { from } },
  } as unknown as Awaited<ReturnType<typeof identity>>);
});
describe("private avatar image route", () => {
  it("serves only the verified owner's fixed key, ignoring query parameters", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    download.mockResolvedValue({
      data: new Blob([bytes], { type: "image/png" }),
      error: null,
    });
    const result = await GET(request);
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(bytes);
    expect(identity).toHaveBeenCalledWith(request);
    expect(from).toHaveBeenCalledWith("avatars");
    expect(download).toHaveBeenCalledWith(uid + "/avatar");
    responseHeaders(result);
  });
  it("does not query storage without verified identity", async () => {
    vi.mocked(identity).mockRejectedValueOnce(unauthorized());
    const result = await GET(request);
    expect(result.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
    responseHeaders(result);
  });
  it("returns a safe 404 for absent or unsupported avatars", async () => {
    download.mockResolvedValueOnce({
      data: null,
      error: { statusCode: "404", message: "secret path" },
    });
    const missing = await GET(request);
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain("secret path");
    responseHeaders(missing);
    for (const blob of [
      new Blob(["<svg/>"], { type: "image/svg+xml" }),
      new Blob([], { type: "image/png" }),
      new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: "image/webp" }),
    ]) {
      download.mockResolvedValueOnce({ data: blob, error: null });
      expect((await GET(request)).status).toBe(404);
    }
  });
  it("maps storage outage to a generic no-store 503", async () => {
    download.mockRejectedValueOnce(new Error("private provider details"));
    const result = await GET(request);
    expect(result.status).toBe(503);
    expect(await result.text()).not.toContain("private provider details");
    responseHeaders(result);
  });
});
