import { expect, it, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/v1/feed/route";
import { requireViewer } from "@/modules/viewer";
import { writeFeed, timeline } from "@/modules/feed-repository";
import { readMusicCatalog } from "@/modules/music-catalog";
import { unauthorized } from "@/lib/api/http";
vi.mock("@/modules/viewer", () => ({ requireViewer: vi.fn() }));
vi.mock("@/modules/feed-repository", () => ({
  writeFeed: vi.fn(),
  timeline: vi.fn(),
}));
vi.mock("@/modules/music-catalog", () => ({ readMusicCatalog: vi.fn() }));
const id = "10000000-0000-4000-8000-000000000001";
const url = "http://localhost/api/v1/feed";
const post = (data: unknown) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireViewer).mockResolvedValue({
    id,
    email: null,
    profile: { id, username: "test", display_name: "Test", bio: "" },
  });
});
it("requires a session and onboarding", async () => {
  vi.mocked(requireViewer)
    .mockRejectedValueOnce(unauthorized())
    .mockResolvedValueOnce({ id, email: null, profile: null });
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await post({ action: "join" })).status).toBe(403);
  expect(writeFeed).not.toHaveBeenCalled();
});
it.each([
  { action: "join", author: id },
  { action: "follow", id },
  { action: "post", body: "oops" },
  { action: "post", body: " ", audience: "members" },
  { action: "comment", id, body: "a".repeat(501) },
  { action: "review", id, decision: "allow" },
  {
    action: "post",
    body: "ok",
    audience: "private",
    attachment: { kind: "url", id },
  },
])("rejects invalid command %j", async (c) => {
  expect((await post(c)).status).toBe(400);
  expect(writeFeed).not.toHaveBeenCalled();
});
it.each(["last=" + id, "q=a&q=b", "user=" + id])(
  "requires valid cursor and filters %s",
  async (q) => {
    expect((await GET(new Request(url + "?" + q))).status).toBe(400);
    expect(timeline).not.toHaveBeenCalled();
  },
);
it.each(["album", "artist"])(
  "validates %s via the catalogue before writing",
  async (kind) => {
    const c = {
      action: "post",
      audience: "members",
      body: "Thoughts",
      attachment: { kind, id },
    };
    expect((await post(c)).status).toBe(200);
    expect(vi.mocked(readMusicCatalog).mock.calls[0][0].get("kind")).toBe(
      kind === "artist" ? kind : "release-group",
    );
    expect(writeFeed).toHaveBeenCalledWith(id, c);
  },
);
