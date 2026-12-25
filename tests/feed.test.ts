import { expect, it, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/v1/feed/route";
import { requireMember } from "@/modules/viewer";
import { writeFeed, timeline, participates } from "@/modules/feed-repository";
import { lookupMusic } from "@/modules/music-catalog";
import { feedQuery } from "@/modules/feed-contract";
import { ApiError, unauthorized } from "@/lib/api/http";
vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));
vi.mock("@/modules/feed-repository", () => ({
  writeFeed: vi.fn(),
  timeline: vi.fn(),
  participates: vi.fn(),
}));
vi.mock("@/modules/music-catalog", () => ({ lookupMusic: vi.fn() }));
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
  vi.mocked(requireMember).mockResolvedValue({
    id,
    email: null,
    profile: { id, username: "test", display_name: "Test", bio: "" },
  });
});
it("requires a session and onboarding", async () => {
  vi.mocked(requireMember)
    .mockRejectedValueOnce(unauthorized())
    .mockRejectedValueOnce(
      new ApiError(403, "onboarding_required", "Complete your profile first."),
    );
  expect((await GET(new Request(url))).status).toBe(401);
  expect((await post({ action: "join" })).status).toBe(403);
  expect(writeFeed).not.toHaveBeenCalled();
});
it.each([
  { action: "join", author: id },
  { action: "follow", id },
  { action: "block", id },
  { action: "block", id: id.toUpperCase() },
  { action: "post", body: "oops" },
  { action: "post", body: " ", audience: "members" },
  { action: "post", body: "bad\0text", audience: "members" },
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
it.each([
  "olderReply=" + id + "&member=" + id,
  "member=" + id + "&following=yes",
  "before=0000-01-01T00:00:00.000Z&last=" + id,
  "last=" + id,
  "q=a&q=b",
  "user=" + id,
])("requires valid cursor and filters %s", async (q) => {
  expect((await GET(new Request(url + "?" + q))).status).toBe(400);
  expect(timeline).not.toHaveBeenCalled();
});
it.each(["album", "artist"])(
  "validates %s via the catalogue before writing",
  async (kind) => {
    vi.mocked(participates).mockResolvedValueOnce(true);
    const canonical = id.slice(0, -1) + "2";
    vi.mocked(lookupMusic).mockResolvedValueOnce({
      kind: kind === "album" ? "release-group" : "artist",
      provider: "musicbrainz",
      name: "Fixture",
      id: canonical,
      type: null,
      artistCredit: null,
      firstReleaseDate: null,
      disambiguation: null,
      country: null,
    });
    const c = {
      action: "post",
      audience: "members",
      body: "Thoughts",
      attachment: { kind, id },
    };
    expect((await post(c)).status).toBe(200);
    expect(lookupMusic).toHaveBeenCalledWith(
      kind === "artist" ? kind : "release-group",
      id,
    );
    expect(writeFeed).toHaveBeenCalledWith(id, {
      ...c,
      attachment: { kind, id: canonical },
    });
  },
);

it("rejects unexpected POST query parameters and accepts explicit undefined olderReply siblings", async () => {
  expect(
    (
      await POST(
        new Request(url + "?x=1", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join" }),
        }),
      )
    ).status,
  ).toBe(400);
  expect(
    feedQuery.safeParse({ olderReply: id, member: undefined }).success,
  ).toBe(true);
  expect((await GET(new Request(url + "?olderReply=" + id))).status).toBe(200);
});

it("requires opt-in before music lookup", async () => {
  vi.mocked(participates).mockResolvedValueOnce(false);
  expect(
    (
      await post({
        action: "post",
        audience: "private",
        body: "Thoughts",
        attachment: { kind: "album", id },
      })
    ).status,
  ).toBe(403);
  expect(lookupMusic).not.toHaveBeenCalled();
  expect(writeFeed).not.toHaveBeenCalled();
});
