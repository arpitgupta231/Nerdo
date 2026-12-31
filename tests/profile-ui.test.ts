import { readFeed } from "@/modules/feed";
import { communityRegistryFor } from "@/modules/community-repository";
import { registryFixture } from "./community-fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Profile from "@/app/profile/page";
import { ProfileEditor } from "@/components/profile-editor";
import { AuthScreen } from "@/components/auth-screen";
import { accent } from "@/components/ui/editorial-styles";

const viewer = {
  id: "10000000-0000-4000-8000-000000000001",
  email: "member@example.test",
  profile: {
    id: "10000000-0000-4000-8000-000000000001",
    display_name: "Aarav Sharma",
    username: "aarav_frames",
    bio: "Late-night rewatches.",
  },
};

vi.mock("@/modules/feed", () => ({ readFeed: vi.fn() }));
vi.mock("@/modules/profile-overview", () => ({
  profileSharingFor: vi.fn(async () => false),
}));
vi.mock("@/modules/community-repository", () => ({
  communityRegistryFor: vi.fn(async () => ({
    joined: ["tv"],
    items: registryFixture,
  })),
}));
vi.mock("@/modules/people", () => ({
  memberProfileFor: vi.fn(async () => ({
    id: viewer.id,
    handle: viewer.profile.username,
    following: false,
    mutual: false,
    followerCount: 2,
    followingCount: 3,
  })),
  memberConnectionsFor: vi.fn(async () => ({ people: [] })),
}));
vi.mock("@/components/profile-favourites", () => ({
  ProfileFavourites: ({ viewerId }: { viewerId: string }) =>
    "Favourites for " + viewerId,
  ProfileFavouritesLoading: () => null,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/modules/viewer", () => ({
  getViewer: vi.fn(async () => viewer),
}));
vi.mock("@/modules/google", () => ({
  googleEnabled: vi.fn(async () => false),
}));

it("renders the editorial Profile page with feed and account controls, not redundant navigation", async () => {
  const html = renderToStaticMarkup(
    await Profile({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("<h1");
  expect(html).toContain("Aarav Sharma");
  expect(html).toContain("@aarav_frames");
  expect(html).toContain('href="/profile/edit"');
  expect(html).not.toContain("Your space");
  expect(html).not.toContain('href="/library"');
  expect(html).not.toContain('href="/taste"');
  expect(html).not.toContain('href="/communities"');
  expect(html).toContain('href="/profile?view=posts"');
  expect(html).toContain('href="/profile?view=followers"');
  expect(html).toContain('href="/profile?view=following"');
  expect(html).not.toContain('href="/profile?view=matching"');
  expect(html).not.toContain("Choose up to five genres");
  expect(html).not.toContain('href="/spotify"');
  expect(html).toContain("member@example.test");
  expect(html).toContain("Log out");
  expect(html).toContain("Share overview");
  expect(html).toContain('href="/profile/privacy"');
  expect(html).toContain("Favourites for " + viewer.id);
  expect(html).toMatch(/<form class="[^"]*max-w-full[^"]*"/);
  expect(html).not.toContain("<main");
});

it("uses the full-width editorial submit action in both profile forms", async () => {
  const { getViewer } = await import("@/modules/viewer");
  for (const onboarding of [false, true]) {
    if (onboarding)
      vi.mocked(getViewer).mockResolvedValueOnce({ ...viewer, profile: null });
    const html = renderToStaticMarkup(await ProfileEditor({ onboarding }));
    const label = onboarding ? "Create profile" : "Save changes";
    expect(html).toContain(`class="${accent} w-full">${label}</button>`);
  }
});

it("wires ProfileEditor username helper text via aria-describedby", async () => {
  const html = renderToStaticMarkup(await ProfileEditor({}));
  expect(html).toContain('for="profile-username"');
  expect(html).toContain('id="profile-username"');
  expect(html).toContain('aria-describedby="profile-username-hint"');
  expect(html).toContain('id="profile-username-hint"');
  expect(html).toContain('aria-describedby="bio-count"');
  expect(html).toContain(viewer.profile.bio.length + " / 240");
  expect(html).toContain("Changing this also updates your Feed handle.");
});

it("wires AuthScreen signup password hint via aria-describedby and accessible link", async () => {
  const mod = await import("@/modules/viewer");
  vi.mocked(mod.getViewer).mockResolvedValueOnce(null);
  const html = renderToStaticMarkup(await AuthScreen({ signup: true }));
  expect(html).toContain('for="auth-password"');
  expect(html).toContain('aria-describedby="auth-password-hint"');
  expect(html).toContain('id="auth-password-hint"');
  expect(html).toContain('aria-label="Show password"');
  expect(html).toContain('aria-controls="auth-password"');
  expect(html).toContain('type="password"');
  expect(html).toContain('autoComplete="new-password"');
  expect(html).toContain("min-h-11");
});

it("preserves the destination when switching from login to signup", async () => {
  const { getViewer } = await import("@/modules/viewer");
  vi.mocked(getViewer).mockResolvedValueOnce(null);
  const html = renderToStaticMarkup(await AuthScreen({ returnTo: "/library" }));
  expect(html).toContain('href="/signup?returnTo=%2Flibrary"');
  expect(html).toContain('autoComplete="current-password"');
  expect(html).not.toContain('id="auth-password-hint"');
});

it("loads only the signed-in profile's posts with its media filter", async () => {
  vi.mocked(readFeed).mockResolvedValueOnce({
    me: viewer.id,
    joined: true,
    staff: false,
    blocks: [],
    reports: [],
    moreReports: false,
    people: [],
    posts: [],
    more: false,
  });
  const html = renderToStaticMarkup(
    await Profile({
      searchParams: Promise.resolve({
        view: "posts",
        member: "10000000-0000-4000-8000-000000000002",
        media: "tv",
      }),
    }),
  );
  expect(readFeed).toHaveBeenCalledWith(viewer.id, {
    member: viewer.id,
    media: "tv",
  });
  expect(communityRegistryFor).toHaveBeenCalledWith(viewer.id);
  expect(html).toContain("No visible posts tagged with TV shows");
  expect(html).not.toContain("Find members");
  expect(html).not.toContain("Favourites for");
});

it("identifies a profile without an email by its handle", async () => {
  const { getViewer } = await import("@/modules/viewer");
  vi.mocked(getViewer).mockResolvedValueOnce({ ...viewer, email: null });
  const html = renderToStaticMarkup(
    await Profile({ searchParams: Promise.resolve({}) }),
  );
  expect(html.split("Signed in as")[1]).toContain("@aarav_frames");
});
