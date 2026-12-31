import { Audience } from "@/components/audience";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, vi, expect } from "vitest";
import {
  MemberFeed,
  PostDestinationPicker,
  canPostTo,
} from "@/components/feed";
import type { Feed, Query } from "@/modules/feed-contract";
import { destination } from "@/lib/return-route";
import { registryFixture } from "./community-fixtures";
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
const me = "10000000-0000-4000-8000-000000000001";
const empty: Feed = {
  me,
  joined: false,
  people: [],
  blocks: [],
  staff: false,
  posts: [],
  more: false,
  moreReports: false,
  reports: [],
};
it.each([
  ["movie", "/catalog/" + me],
  ["tv", "/catalog/" + me],
  ["album", "/catalog/music/itunes/album/42"],
  ["album", "/catalog/music/album/" + me],
] as const)(
  "renders a linked %s review and keeps interactions on the post (%s)",
  (kind, href) => {
    const album = kind === "album";
    const store = href.includes("itunes");
    const html = render({
      ...empty,
      joined: true,
      posts: [
        {
          id: me,
          author: "10000000-0000-4000-8000-000000000002",
          handle: "mira",
          created: "2026-12-24T00:00:00.000Z",
          body: "An <unexpected> ending",
          title: "Nightfall",
          title_id: album ? null : me,
          music_id: album && !store ? me : null,
          itunes_id: store ? "42" : null,
          music_kind: album ? "album" : null,
          review: {
            kind,
            rating: album ? null : 4.5,
            spoiler: !album,
            poster: null,
            date: "2025",
            artists: album ? ["Luna"] : [],
          },
          audience: "members",
          hearts: 2,
          liked: true,
          commentCount: 0,
          comments: [],
          moreReplies: false,
        },
      ],
    });
    const post = html.match(/<article[^]*?<\/article>/)?.[0] ?? "";
    expect(post).toContain("@mira");
    expect(post).toContain('href="' + href + '"');
    expect(post).toContain("Nightfall");
    expect(post).toContain("2 likes");
    expect(post).toContain("Reply");
    expect(post).toContain("An &lt;unexpected&gt; ending");
    if (album) {
      expect(post).toContain("Album · 2025 · Luna");
      expect(post).not.toContain(" / 5");
      expect(post).not.toContain("Reveal spoiler");
    } else {
      expect(post).toContain(
        kind === "movie" ? "Movie · 2025" : "TV show · 2025",
      );
      expect(post).toContain("4.5 / 5");
      expect(post).toMatch(
        /<details><summary[^>]*>Reveal spoiler review<\/summary><p[^>]*>An /,
      );
    }
  },
);
function render(data: Feed) {
  return renderToStaticMarkup(
    createElement(MemberFeed, {
      data,
      handle: "luna",
      query: {},
      joinedCommunities: data.joined ? ["movie", "album"] : [],
    }),
  );
}
it("opens the Feed shell and composer without enrollment, preserving member visibility", () => {
  const html = render(empty);
  expect(html).toContain("Show member posts");
  expect(html).toContain("New post");
  expect(html).toContain("lists @luna in the member directory");
  expect(html).not.toContain("Join member feed");
  expect(html).not.toContain("Search by handle");
  expect(html).toContain('href="/feed/communities"');
  expect(html).toContain("No joined communities yet.");
  expect(html).not.toContain("Discover more");
});
it("clears empty media filters without leaving the current timeline", () => {
  for (const { query, personal, href } of [
    {
      query: { following: "yes" as const },
      personal: false,
      href: "/feed?following=yes",
    },
    { query: { member: me }, personal: true, href: "/profile?view=posts" },
  ]) {
    const html = renderToStaticMarkup(
      createElement(MemberFeed, {
        data: { ...empty, joined: true },
        handle: "luna",
        query: { ...query, media: "album" },
        personal,
      }),
    );
    expect(html).toContain("No visible posts tagged with Albums");
    expect(html).toContain('href="' + href + '">Clear media filter</a>');
  }
});
it("keeps joined communities and privacy controls without the Discover more panel", () => {
  const html = render({ ...empty, joined: true });
  expect(html).toContain('aria-label="Communities"');
  expect(html).toContain("<details");
  for (const topic of ["movie", "album"]) {
    expect(html).toContain('href="/communities/' + topic + '"');
  }
  for (const topic of ["tv", "artist"]) {
    expect(html).not.toContain('href="/communities/' + topic + '"');
  }
  expect(html).not.toContain("Discover more");
  expect(html).not.toContain('href="/taste?view=matching"');
  expect(html).toContain("Privacy &amp; blocks");
  expect(html).toContain('href="/feed/communities"');
  expect(html).not.toContain("My posts");
  expect(html).not.toContain('href="/profile?view=posts"');
  expect(html).not.toContain('href="/catalog"');
  expect(html).not.toContain('href="/catalog?kind=people"');
  expect(html).not.toContain("Search by handle");
  expect(html).not.toContain('value="community=movie"');
  expect(html).toContain('value="media=movie"');
});

it("shows only the chosen community information and direct join action", () => {
  const html = renderToStaticMarkup(
    createElement(MemberFeed, {
      data: empty,
      handle: "luna",
      query: { community: "album" },
      communityDirectory: registryFixture,
      communityRecord: registryFixture.find((item) => item.slug === "album"),
    }),
  );
  expect(html).toContain("About Albums");
  expect(html).toContain("Full-length releases");
  expect(html).toContain("Join community");
  expect(html).toContain("Community guidelines");
  expect(html).not.toContain("Find members");
  expect(html).not.toContain("Community feeds");
  expect(html).not.toContain("Search by handle");
  expect(html).not.toContain('value="community=album"');
  expect(html).not.toContain(
    "Posts from this community shared with Feed members.",
  );
});

it("offers honest post destinations and requires the joined destination and Members audience independently of tags", () => {
  const html = renderToStaticMarkup(
    createElement(PostDestinationPicker, {
      value: "feed",
      joined: ["album", "artist"],
      change: () => {},
    }),
  );
  expect(html).toContain('aria-label="Post destination"');
  expect(html).toContain('<option value="feed" selected="">Feed');
  expect(html).toContain('<option value="album">Albums');
  expect(html).toContain('<option value="artist">Artists');
  expect(html).not.toContain('<option value="movie">');
  expect(canPostTo("feed", [], "private")).toBe(true);
  expect(canPostTo("album", ["album"], "members")).toBe(true);
  expect(canPostTo("album", [], "members")).toBe(false);
  expect(canPostTo("album", ["album"], "private")).toBe(false);
  expect(canPostTo("album", ["album"], "mutuals")).toBe(false);
});
it("defaults to private and renders only internal catalogue links and safe text", () => {
  const html = render({
    ...empty,
    joined: true,
    more: true,
    posts: [
      {
        author: me,
        handle: "luna",
        id: me,
        created: "2026-12-24T00:00:00.000Z",
        body: "<b>Test</b>",
        title_id: null,
        title: null,
        music_id: me,
        music_kind: "album",
        audience: "private",
        moreReplies: false,
        comments: [],
        commentCount: 0,
        hearts: 0,
        liked: false,
      },
    ],
  });
  expect(
    renderToStaticMarkup(
      createElement(Audience, { value: "private", change: () => {} }),
    ),
  ).toMatch(/<option value="private" selected="">Only me/);
  expect(html).toContain("/catalog/music/album/" + me);
  expect(html).toContain("&lt;b&gt;Test&lt;/b&gt;");
  expect(html).toContain("last=" + me);
  expect(html).not.toContain("Queue clear");
});
it("keeps a catalogue attachment through login without accepting return URLs", () => {
  const target = "/feed?kind=album&id=" + me;
  expect(destination(target)).toBe(target);
  expect(destination("/feed?next=https://example.com")).toBeUndefined();
});

it("keeps management in the personal Posts section", () => {
  const html = renderToStaticMarkup(
    createElement(MemberFeed, {
      data: { ...empty, joined: true },
      handle: "luna",
      personal: true,
      query: { member: me },
    }),
  );
  expect(html).toContain("My posts");
  expect(html).toContain("Filter posts");
  expect(html).not.toContain("Find members");
  expect(html).not.toContain("Discover more");
  expect(html).toContain("shared any posts yet");
});

it("uses conflict-safe destructive classes, avoids outer fieldset, and keeps olderReply contract valid", () => {
  const other = "10000000-0000-4000-8000-000000000002";
  const reply = "10000000-0000-4000-8000-000000000003";
  const html = renderToStaticMarkup(
    createElement(MemberFeed, {
      data: {
        ...empty,
        joined: true,
        people: [{ id: other, handle: "mira", following: true, mutual: true }],
        posts: [
          {
            author: other,
            handle: "mira",
            id: me,
            created: "2026-12-24T00:00:00.000Z",
            body: "Film note",
            title_id: me,
            title: null,
            music_id: null,
            music_kind: null,
            audience: "members",
            moreReplies: true,
            comments: [
              { id: reply, author: me, handle: "luna", body: "Reply text" },
            ],
            commentCount: 2,
            hearts: 1,
            liked: false,
          },
        ],
      },
      handle: "luna",
      query: { olderReply: reply },
    }),
  );
  expect(html).not.toMatch(/<fieldset disabled/);
  expect(html).not.toContain('aria-label="Search handles"');
  expect(html).toContain("1 like");
  expect(html).not.toContain("1 likes");
  expect(html).toContain('value="media=album"');
  expect(html).not.toContain('value="community=album"');
  const post = html.match(/<article[^]*?<\/article>/)?.[0];
  expect(post).toContain("Title");
  expect(post).not.toContain("Album");
  expect(html).toContain('href="/feed?olderReply=' + reply + '"');
});

const timestampCases: { personal: boolean; query: Query }[] = [
  { personal: false, query: {} },
  { personal: true, query: { member: me } },
  { personal: false, query: { community: "album" } },
];
it.each(timestampCases)(
  "shows the India upload time in feed, personal posts and community posts",
  ({ personal, query }) => {
    const instant = "2026-12-31T18:30:00.000Z";
    const html = renderToStaticMarkup(
      createElement(MemberFeed, {
        data: {
          ...empty,
          joined: true,
          communityJoined: query.community ? true : undefined,
          posts: [
            {
              author: me,
              handle: "luna",
              id: me,
              created: instant,
              body: "Midnight post",
              title_id: null,
              title: null,
              music_id: null,
              music_kind: null,
              audience: "members",
              moreReplies: false,
              comments: [],
              commentCount: 0,
              hearts: 0,
              liked: false,
            },
          ],
        },
        handle: "luna",
        personal,
        query,
        joinedCommunities: ["album"],
        communityDirectory: registryFixture,
        communityRecord: query.community
          ? registryFixture.find((item) => item.slug === "album")
          : undefined,
      }),
    );
    expect(html).toContain("Midnight post");
    expect(html).toContain("1 Jan 2027, 00:00");
    expect(html).toMatch(
      /<time datetime="2026-12-31T18:30:00\.000Z">1 Jan 2027, 00:00<\/time>/i,
    );
    expect(html).not.toContain("00:00 UTC");
    expect(html).not.toContain("00:00 IST");
  },
);
