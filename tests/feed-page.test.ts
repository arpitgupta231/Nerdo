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

it("marks the personal feed as current", () => {
  const html = renderToStaticMarkup(
    createElement(MemberFeed, {
      data: { ...empty, joined: true },
      handle: "luna",
      query: { member: me },
    }),
  );
  expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*>My posts/);
});
