import { beforeEach, it, expect, vi } from "vitest";
import Communities from "@/app/feed/communities/page";
import LegacyCommunities from "@/app/communities/page";
import CommunityPage from "@/app/communities/[slug]/page";
import Feed from "@/app/feed/page";
import Profile from "@/app/profile/page";
import Taste from "@/app/taste/page";
import { getViewer } from "@/modules/viewer";
import { readFeed } from "@/modules/feed";
vi.mock("@/modules/viewer", () => ({ getViewer: vi.fn() }));
vi.mock("@/modules/feed", () => ({ readFeed: vi.fn() }));
vi.mock("@/components/profile-favourites", () => ({
  ProfileFavourites: () => null,
  ProfileFavouritesLoading: () => null,
}));
vi.mock("@/modules/discovery", () => ({ discoveryPage: vi.fn() }));
vi.mock("@/modules/taste-repository", () => ({ portraitFor: vi.fn() }));
vi.mock("@/modules/discovery-repository", () => ({ discoveryFor: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
beforeEach(() => {
  vi.mocked(getViewer).mockReset();
  vi.mocked(readFeed).mockReset();
});
it.each([
  "/feed?following=yes",
  "/feed?media=movie",
  "/profile?view=posts",
  "/taste?view=matching",
])(
  "preserves %s through login and onboarding before reading posts",
  async (url) => {
    const [path, query] = url.split("?");
    const page = path === "/feed" ? Feed : path === "/taste" ? Taste : Profile;
    const searchParams = Promise.resolve(
      Object.fromEntries(new URLSearchParams(query)),
    );
    for (const route of ["/login", "/onboarding"]) {
      vi.mocked(getViewer).mockResolvedValueOnce(
        route === "/login"
          ? null
          : {
              id: "10000000-0000-4000-8000-000000000001",
              email: null,
              profile: null,
            },
      );
      await expect(page({ searchParams })).rejects.toThrow(
        new Error(route + "?returnTo=" + encodeURIComponent(url)),
      );
    }
    expect(readFeed).not.toHaveBeenCalled();
  },
);

it("redirects legacy community links and preserves the canonical community through auth", async () => {
  await expect(
    Feed({ searchParams: Promise.resolve({ community: "tv" }) }),
  ).rejects.toThrow("/communities/tv");
  expect(getViewer).not.toHaveBeenCalled();
  for (const route of ["/login", "/onboarding"]) {
    vi.mocked(getViewer).mockResolvedValueOnce(
      route === "/login"
        ? null
        : {
            id: "10000000-0000-4000-8000-000000000001",
            email: null,
            profile: null,
          },
    );
    await expect(
      CommunityPage({
        params: Promise.resolve({ slug: "tv" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow(new Error(route + "?returnTo=%2Fcommunities%2Ftv"));
  }
  expect(readFeed).not.toHaveBeenCalled();
});

it("preserves the nested Communities route through auth and redirects legacy links", async () => {
  for (const route of ["/login", "/onboarding"]) {
    vi.mocked(getViewer).mockResolvedValueOnce(
      route === "/login"
        ? null
        : {
            id: "10000000-0000-4000-8000-000000000001",
            email: null,
            profile: null,
          },
    );
    await expect(Communities()).rejects.toThrow(
      new Error(route + "?returnTo=%2Ffeed%2Fcommunities"),
    );
  }
  expect(() => LegacyCommunities()).toThrow("/feed/communities");
});

it("redirects old Profile matching links to Taste", async () => {
  await expect(
    Profile({ searchParams: Promise.resolve({ view: "matching" }) }),
  ).rejects.toThrow("/taste?view=matching");
});
