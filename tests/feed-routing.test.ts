import FeedPage from "@/app/feed/page";
import { readFeed } from "@/modules/feed";
import { communityRegistryFor } from "@/modules/community-repository";
import { expect, it, vi } from "vitest";

const me = "aaaaaaaa-0000-4000-8000-000000000001";
const id = "bbbbbbbb-0000-4000-8000-000000000002";
vi.mock("@/modules/viewer", () => ({
  getViewer: async () => ({ id: me, profile: { username: "luna" } }),
}));
vi.mock("@/modules/feed", () => ({ readFeed: vi.fn() }));
vi.mock("@/modules/community-repository", () => ({
  communityRegistryFor: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));

it("routes self links to Profile Posts even with uppercase UUIDs, preserving the page", async () => {
  const before = "2026-12-24T00:00:00.000Z";
  await expect(
    FeedPage({
      searchParams: Promise.resolve({
        member: me.toUpperCase(),
        media: "album",
        before,
        last: id,
      }),
    }),
  ).rejects.toThrow(
    "/profile?view=posts&media=album&before=" +
      encodeURIComponent(before) +
      "&last=" +
      id,
  );
  expect(readFeed).not.toHaveBeenCalled();
});

it("keeps the composer attachment without loading a self timeline in Feed", async () => {
  await expect(
    FeedPage({
      searchParams: Promise.resolve({
        member: me,
        kind: "album",
        id,
        media: "album",
      }),
    }),
  ).rejects.toThrow("/feed?kind=album&id=" + id + "&media=album");
  expect(readFeed).not.toHaveBeenCalled();
});

it("passes only the viewer's joined topics into Feed without changing membership", async () => {
  vi.mocked(readFeed).mockResolvedValueOnce({
    me,
    joined: false,
    staff: false,
    people: [],
    posts: [],
    blocks: [],
    reports: [],
    moreReports: false,
    more: false,
  });
  vi.mocked(communityRegistryFor).mockResolvedValueOnce({
    participating: false,
    joined: [],
    items: [],
  });
  const shell = await FeedPage({ searchParams: Promise.resolve({}) });
  const timeline = shell.props.children;
  const page = await timeline.type(timeline.props);
  expect(readFeed).toHaveBeenCalledWith(me, {});
  expect(communityRegistryFor).toHaveBeenCalledWith(me);
  expect(page.props.joinedCommunities).toEqual([]);
  expect(page.props.data.joined).toBe(false);
});

it("redirects legacy community links to the canonical slug page without losing a tagged draft", async () => {
  await expect(
    FeedPage({
      searchParams: Promise.resolve({
        community: "indie-cinema",
        kind: "album",
        id,
      }),
    }),
  ).rejects.toThrow("/communities/indie-cinema?kind=album&id=" + id);
});
