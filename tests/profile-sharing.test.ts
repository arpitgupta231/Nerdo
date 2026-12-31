import { beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/v1/profile-sharing/route";
import { requireMember } from "@/modules/viewer";
import {
  profileSharingFor,
  setProfileSharing,
} from "@/modules/profile-overview";
import { unauthorized } from "@/lib/api/http";

vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));
vi.mock("@/modules/profile-overview", () => ({
  profileSharingFor: vi.fn(),
  setProfileSharing: vi.fn(),
}));
const id = "10000000-0000-4000-8000-000000000001";
const url = "http://localhost/api/v1/profile-sharing";
const post = (data: unknown) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireMember).mockResolvedValue({
    id,
    email: null,
    profile: { id, username: "fixture", display_name: "Fixture", bio: "" },
  });
  vi.mocked(profileSharingFor).mockResolvedValue(false);
  vi.mocked(setProfileSharing).mockImplementation(async (_owner, shared) => ({
    shared,
  }));
});
it("defaults to private and returns a private no-store response", async () => {
  const response = await GET(new Request(url));
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ data: { shared: false } });
  expect(profileSharingFor).toHaveBeenCalledWith(id);
});
it("accepts explicit sharing and revocation for the verified owner", async () => {
  for (const shared of [true, false]) {
    const response = await post({ shared });
    expect(await response.json()).toEqual({ data: { shared } });
    expect(setProfileSharing).toHaveBeenCalledWith(id, shared);
  }
});
it("rejects spoofed owners, nonboolean flags and anonymous access", async () => {
  expect((await post({ shared: true, owner: id })).status).toBe(400);
  expect((await post({ shared: "true" })).status).toBe(400);
  vi.mocked(requireMember).mockRejectedValue(unauthorized());
  expect((await post({ shared: true })).status).toBe(401);
  expect(setProfileSharing).not.toHaveBeenCalled();
});
