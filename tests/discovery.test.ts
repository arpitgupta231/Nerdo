import { beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/v1/discovery/route";
import { discoveryPage, suggestedGenres } from "@/modules/discovery";
import { discoveryFor, saveDiscovery } from "@/modules/discovery-repository";
import { tasteFor } from "@/modules/taste-repository";
import { requireMember } from "@/modules/viewer";
import { feedQuery } from "@/modules/feed-contract";
import { destination } from "@/lib/return-route";
import { unauthorized } from "@/lib/api/http";

vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));
vi.mock("@/modules/taste-repository", () => ({ tasteFor: vi.fn() }));
vi.mock("@/modules/discovery-repository", () => ({
  discoveryFor: vi.fn(),
  saveDiscovery: vi.fn(),
}));
const id = "10000000-0000-4000-8000-000000000001";
const path = "http://localhost/api/v1/discovery";
const post = (command: unknown) =>
  POST(
    new Request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    }),
  );
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireMember).mockResolvedValue({
    id,
    email: null,
    profile: { id, username: "fixture", display_name: "Fixture", bio: "" },
  });
  vi.mocked(saveDiscovery).mockResolvedValue({ ok: true });
});
it("requires a member, rejects unexpected queries and leaves the repository untouched", async () => {
  vi.mocked(requireMember).mockRejectedValueOnce(unauthorized());
  expect((await GET(new Request(path))).status).toBe(401);
  expect((await GET(new Request(path + "?member=" + id))).status).toBe(400);
  expect(discoveryFor).not.toHaveBeenCalled();
});
it.each([
  { action: "join", community: "tv" },
  { action: "leave", community: "album" },
  { action: "match", genres: ["Drama"] },
  { action: "match", genres: [] },
])(
  "passes only explicit choices to the signed-in owner %j",
  async (command) => {
    expect((await post(command)).status).toBe(200);
    expect(saveDiscovery).toHaveBeenCalledWith(id, command);
  },
);
it.each([
  { action: "join", community: "INVALID SLUG" },
  { action: "match", genres: ["Drama", "Drama"] },
  {
    action: "match",
    genres: ["Action", "History", "Drama", "War", "Music", "Comedy"],
  },
  { action: "match", genres: ["Other"] },
  { action: "leave", community: "artist", owner: id },
])("rejects invalid choices %j", async (command) => {
  expect((await post(command)).status).toBe(400);
  expect(saveDiscovery).not.toHaveBeenCalled();
});
it("keeps opt-out controls available if optional Taste hints fail", async () => {
  const data = {
    participating: true,
    communities: [],
    genres: ["Drama" as const],
    matches: [],
  };
  vi.mocked(discoveryFor).mockResolvedValue(data);
  vi.mocked(tasteFor).mockRejectedValueOnce(new Error("unavailable"));
  expect(await discoveryPage(id)).toEqual({ data, suggestions: [] });
  expect(await (await GET(new Request(path))).json()).toEqual({ data });
  expect(tasteFor).toHaveBeenCalledTimes(1);
});
it("uses only distinct positive supported genres as private suggestions", () => {
  expect(
    suggestedGenres([
      { name: "Drama", score: 3 },
      { name: "drama", score: 2 },
      { name: "Other", score: 1 },
      { name: "Music", score: 0 },
      { name: "Comedy", score: -1 },
    ]),
  ).toEqual(["Drama"]);
});
it("preserves community destinations and prevents mixed timeline filters", () => {
  for (const path of ["/communities", "/feed?community=movie"])
    expect(destination(path)).toBe(path);
  expect(feedQuery.safeParse({ community: "artist" }).success).toBe(true);
  for (const filter of [
    { member: id },
    { following: "yes" },
    { olderReply: id },
  ])
    expect(feedQuery.safeParse({ community: "movie", ...filter }).success).toBe(
      false,
    );
});
