import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/communities/route";
import {
  communityRegistryFor,
  communityBySlug,
} from "@/modules/community-repository";
import { requireMember } from "@/modules/viewer";
import { unauthorized } from "@/lib/api/http";
import { communityFixture } from "./community-fixtures";
import CommunityPage from "@/app/communities/[slug]/page";
import { readFeed } from "@/modules/feed";

const id = "51000000-0000-4000-8000-000000000001";
const record = communityFixture("indie-cinema", "Indie cinema");
const viewer = {
  id,
  email: null,
  profile: { id, username: "fixture", display_name: "Fixture", bio: "" },
};
const directory = {
  participating: true,
  joined: ["indie-cinema"],
  items: [record],
};
vi.mock("@/modules/viewer", () => ({
  requireMember: vi.fn(),
  getViewer: async () => viewer,
}));
vi.mock("@/modules/community-repository", () => ({
  communityRegistryFor: vi.fn(),
  communityBySlug: vi.fn(),
}));
vi.mock("@/modules/feed", () => ({ readFeed: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw Error(path);
  },
  notFound: () => {
    throw Error("404");
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireMember).mockResolvedValue(viewer);
  vi.mocked(communityRegistryFor).mockResolvedValue(directory);
});
const path = "http://localhost/api/v1/communities";

it("authenticates directory searches and delegates the literal query and owner", async () => {
  const result = await GET(new Request(path + "?q=indie+cinema"));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ data: directory });
  expect(communityRegistryFor).toHaveBeenCalledWith(id, "indie cinema");
});

it("rejects guest, unknown and duplicate search parameters before registry reads", async () => {
  vi.mocked(requireMember).mockRejectedValueOnce(unauthorized());
  expect((await GET(new Request(path))).status).toBe(401);
  expect((await GET(new Request(path + "?owner=" + id))).status).toBe(400);
  expect((await GET(new Request(path + "?q=a&q=b"))).status).toBe(400);
  expect(communityRegistryFor).not.toHaveBeenCalled();
});

it("loads a genuine dynamic slug and a viewer-scoped timeline", async () => {
  vi.mocked(communityBySlug).mockResolvedValueOnce(record);
  vi.mocked(readFeed).mockResolvedValueOnce({
    me: id,
    joined: true,
    communityJoined: true,
    staff: false,
    people: [],
    posts: [],
    blocks: [],
    reports: [],
    more: false,
    moreReports: false,
  });
  const page = await CommunityPage({
    params: Promise.resolve({ slug: "indie-cinema" }),
    searchParams: Promise.resolve({}),
  });
  expect(communityBySlug).toHaveBeenCalledWith(id, "indie-cinema");
  expect(readFeed).toHaveBeenCalledWith(id, {
    community: "indie-cinema",
    before: undefined,
    last: undefined,
  });
  expect(page.props.communityRecord).toEqual(record);
  expect(page.props.joinedCommunities).toEqual(["indie-cinema"]);
});

it("does not query a timeline for an unknown or malformed slug", async () => {
  vi.mocked(communityBySlug).mockResolvedValueOnce(null);
  const page = (slug: string) =>
    CommunityPage({
      params: Promise.resolve({ slug }),
      searchParams: Promise.resolve({}),
    });
  await expect(page("invalid slug")).rejects.toThrow("404");
  await expect(page("missing")).rejects.toThrow("404");
  expect(readFeed).not.toHaveBeenCalled();
});
