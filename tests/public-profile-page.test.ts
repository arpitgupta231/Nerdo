import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/u/[username]/page";
import PublicTaste from "@/app/u/[username]/taste/page";
import { destination } from "@/lib/return-route";
import { getViewer } from "@/modules/viewer";
import { memberConnectionsFor, memberProfileFor } from "@/modules/people";
import { readFeed } from "@/modules/feed";
import { memberOverviewFor } from "@/modules/profile-overview";
import { sharedTasteFor } from "@/modules/taste-sharing-repository";
vi.mock("@/modules/taste-sharing-repository", () => ({
  sharedTasteFor: vi.fn(async () => null),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not-found");
  },
  redirect: (path: string) => {
    throw new Error("redirect:" + path);
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/modules/viewer", () => ({ getViewer: vi.fn() }));
vi.mock("@/modules/people", () => ({
  memberConnectionsFor: vi.fn(),
  memberProfileFor: vi.fn(),
}));
vi.mock("@/modules/feed", () => ({ readFeed: vi.fn() }));
vi.mock("@/modules/profile-overview", () => ({ memberOverviewFor: vi.fn() }));
vi.mock("@/modules/profile-favourites", () => ({
  profileFavouritesFor: vi.fn(),
}));

const me = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const profile = {
  id: other,
  handle: "luna",
  following: false,
  mutual: false,
  followerCount: 2,
  followingCount: 1,
};
const publicTaste = () =>
  PublicTaste({ params: Promise.resolve({ username: "luna" }) });
it("shows a linked badge only with consent and checks access again on direct navigation", async () => {
  expect(destination("/u/luna/taste")).toBe("/u/luna/taste");
  expect(renderToStaticMarkup(await render())).not.toContain("/u/luna/taste");
  vi.mocked(sharedTasteFor).mockResolvedValueOnce({
    primary: "Cinephile",
    trait: null,
    mix: [{ kind: "movie", percent: 100 }],
    creators: [],
    genres: [],
  });
  const html = renderToStaticMarkup(await render());
  expect(html).toContain('href="/u/luna/taste"');
  expect(html).toContain("Cinephile");
  expect(sharedTasteFor).toHaveBeenCalledWith(me, other);
  vi.mocked(sharedTasteFor).mockResolvedValueOnce({
    primary: "Album Head",
    trait: null,
    mix: [{ kind: "album", percent: 100 }],
    creators: [{ axis: "artist", name: "Test artist" }],
    genres: [],
  });
  const direct = renderToStaticMarkup(await publicTaste());
  expect(direct).toContain("Test artist");
  expect(direct).not.toContain("Secret bio");
  expect(direct).not.toContain("private@example.test");
  await expect(publicTaste()).rejects.toThrow("not-found");
  vi.mocked(sharedTasteFor).mockClear();
  vi.mocked(memberProfileFor).mockResolvedValueOnce(null);
  await expect(publicTaste()).rejects.toThrow("not-found");
  vi.mocked(getViewer).mockResolvedValueOnce(null);
  await expect(publicTaste()).rejects.toThrow("redirect:/login");
  expect(sharedTasteFor).not.toHaveBeenCalled();
});
const render = (
  q: Record<string, string | string[] | undefined> = {},
  username = "luna",
) =>
  Page({
    params: Promise.resolve({ username }),
    searchParams: Promise.resolve(q),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getViewer).mockResolvedValue({
    id: me,
    email: "private@example.test",
    profile: {
      id: me,
      username: "reader",
      display_name: "Private name",
      bio: "Secret bio",
    },
  });
  vi.mocked(memberProfileFor).mockResolvedValue(profile);
  vi.mocked(memberOverviewFor).mockResolvedValue(null);
  vi.mocked(memberConnectionsFor).mockResolvedValue({
    people: [{ id: me, handle: "reader", following: false, mutual: false }],
  });
  vi.mocked(readFeed).mockResolvedValue({
    me,
    joined: true,
    staff: false,
    people: [],
    blocks: [],
    reports: [],
    moreReports: false,
    more: false,
    posts: [],
  });
});
it("does not look up a profile before verified sign-in or completed onboarding", async () => {
  vi.mocked(getViewer)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: me, email: null, profile: null });
  await expect(render({ view: "followers" })).rejects.toThrow(
    "redirect:/login?returnTo=%2Fu%2Fluna%3Fview%3Dfollowers",
  );
  await expect(render()).rejects.toThrow(
    "redirect:/onboarding?returnTo=%2Fu%2Fluna",
  );
  expect(memberProfileFor).not.toHaveBeenCalled();
});
it("rejects malformed routes and returns own canonical profile", async () => {
  await expect(
    render({ view: "followers", after: "bad-path" }),
  ).rejects.toThrow("not-found");
  await expect(render({}, "reader")).rejects.toThrow("redirect:/profile");
  expect(memberProfileFor).not.toHaveBeenCalled();
});
it("does not disclose a missing, blocked or non-participating profile", async () => {
  vi.mocked(memberProfileFor).mockResolvedValueOnce(null);
  await expect(render({ view: "followers" })).rejects.toThrow("not-found");
  expect(memberConnectionsFor).not.toHaveBeenCalled();
  expect(readFeed).not.toHaveBeenCalled();
});
it("renders only the social profile and viewer-visible posts", async () => {
  const html = renderToStaticMarkup(await render());
  expect(html).toContain("@luna");
  expect(html).toContain("This member keeps their overview private.");
  expect(html).toContain("/u/luna?view=posts");
  expect(html).toContain('href="/u/luna?view=followers"');
  expect(html).toContain('aria-label="Follow @luna"');
  expect(html).not.toContain("Secret bio");
  expect(html).not.toContain("private@example.test");
  expect(readFeed).toHaveBeenCalledWith(me, { member: other });
});
it("renders followers with a self link and no self-follow action", async () => {
  const html = renderToStaticMarkup(await render({ view: "followers" }));
  expect(html).toContain("@reader");
  expect(html).toContain('href="/profile"');
  expect(html).not.toContain('aria-label="Follow @reader"');
  expect(memberConnectionsFor).toHaveBeenCalledWith(
    me,
    other,
    "followers",
    undefined,
  );
  expect(readFeed).not.toHaveBeenCalled();
  expect(memberOverviewFor).not.toHaveBeenCalled();
});
it("permits only safe profile return targets", () => {
  expect(destination("/u/luna?view=followers&after=reader")).toBe(
    "/u/luna?view=followers&after=reader",
  );
  expect(destination("/u/luna?view=posts")).toBe("/u/luna?view=posts");
  expect(destination("/u/luna?view=posts&after=reader")).toBeUndefined();
  expect(destination("/profile/privacy")).toBe("/profile/privacy");
  expect(destination("/profile?view=following")).toBe(
    "/profile?view=following",
  );
  expect(destination("/u/luna?view=followers&view=following")).toBeUndefined();
  expect(destination("/u/luna?after=reader")).toBeUndefined();
  expect(destination("/u/luna?view=followers&after=../../foo")).toBeUndefined();
});

it("shows only the consented overview and does not expose account controls", async () => {
  vi.mocked(memberOverviewFor).mockResolvedValueOnce({
    displayName: "Luna",
    bio: "Shared member bio",
    films: [{ id: other, title: "Shared Film", cover: null }],
    albums: [],
  });
  const html = renderToStaticMarkup(await render());
  expect(html).toContain("Shared member bio");
  expect(html).toContain("Shared Film");
  expect(html).toContain("Favourite Films");
  expect(html).not.toContain("Find a favourite");
  expect(html).not.toContain("saved favourites in Library");
  expect(html).not.toContain("private@example.test");
  expect(memberOverviewFor).toHaveBeenCalledWith(me, other);
});

it("keeps the posts route distinct and does not load the overview there", async () => {
  const html = renderToStaticMarkup(await render({ view: "posts" }));
  expect(html).toContain("Posts");
  expect(html).not.toContain("This member keeps their overview private.");
  expect(memberOverviewFor).not.toHaveBeenCalled();
});

it("shows India timestamps consistently on public overview and posts", async () => {
  const fixture = {
    me,
    joined: true,
    staff: false,
    people: [],
    blocks: [],
    reports: [],
    moreReports: false,
    more: false,
    posts: [
      {
        author: other,
        handle: "luna",
        id: other,
        created: "2026-12-31T18:30:00.000Z",
        body: "Midnight public post",
        title_id: null,
        title: null,
        music_id: null,
        music_kind: null,
        audience: "members" as const,
        moreReplies: false,
        comments: [],
        commentCount: 0,
        hearts: 0,
        liked: false,
      },
    ],
  };
  for (const query of [{}, { view: "posts" }]) {
    vi.mocked(readFeed).mockResolvedValueOnce(fixture);
    const html = renderToStaticMarkup(await render(query));
    expect(html).toContain("Midnight public post");
    expect(html).toContain("1 Jan 2027, 00:00");
    expect(html).toMatch(/datetime="2026-12-31T18:30:00\.000Z"/i);
    expect(html).not.toContain("00:00 UTC");
  }
});
