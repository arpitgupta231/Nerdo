import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, vi, expect } from "vitest";
import { MemberFeed, Audience } from "@/components/feed";
import type { Feed } from "@/modules/feed-contract";
import { destination } from "@/lib/return-route";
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
function render(data: Feed) {
  return renderToStaticMarkup(
    createElement(MemberFeed, { data, handle: "luna", query: {} }),
  );
}
it("requires joining before composing or browsing", () => {
  const html = render(empty);
  expect(html).toContain("Join member feed");
  expect(html).not.toContain("New post");
  expect(html).not.toContain("Find members");
  expect(html).toContain('href="/feed/communities"');
});
it("links joined members to each community, taste matches and catalogue discovery", () => {
  const html = render({ ...empty, joined: true });
  for (const topic of ["movie", "tv", "album", "artist"]) {
    expect(html).toContain('href="/feed?community=' + topic + '"');
  }
  expect(html).toContain('href="/profile?view=matching"');
  expect(html).toContain('href="/feed/communities"');
  expect(html).not.toContain("My posts");
  expect(html).not.toContain('href="/profile?view=posts"');
  expect(html).toContain('href="/catalog"');
  expect(render(empty)).not.toContain("Discover more");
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
  expect(html).toContain('aria-label="Unfollow @mira"');
  expect(html).toContain("1 like");
  expect(html).not.toContain("1 likes");
  expect(html).toContain('value="media=album"');
  expect(html).toContain('value="community=album"');
  const post = html.match(/<article[^]*?<\/article>/)?.[0];
  expect(post).toContain("Title");
  expect(post).not.toContain("Album");
  expect(html).toContain('href="/feed?olderReply=' + reply + '"');
});
