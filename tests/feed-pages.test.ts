import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, vi, expect, afterEach } from "vitest";
import { MemberFeed } from "@/components/feed";
import { appendPage, pageParams, readPage } from "@/components/feed-pages";
import { feedQuery, type Feed } from "@/modules/feed-contract";
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const uuid = (i: number) =>
  "10000000-0000-4000-8000-" + String(i).padStart(12, "0");
const post = (i: number): Feed["posts"][number] => ({
  author: uuid(90),
  handle: "mira",
  id: uuid(i),
  created: "2026-12-29T00:00:00.000Z",
  body: "Another listen",
  audience: "members",
  destination: "feed",
  community: null,
  title: null,
  title_id: null,
  music_id: uuid(15),
  music_kind: "album",
  moreReplies: false,
  comments: [],
  commentCount: 0,
  hearts: 0,
  liked: false,
});
const data: Feed = {
  me: uuid(91),
  joined: true,
  staff: false,
  people: [],
  blocks: [],
  moreReports: false,
  reports: [],
  posts: [post(5), post(4)],
  more: true,
};
afterEach(() => vi.unstubAllGlobals());

it("retains both filters and replaces both parts of a tied timestamp cursor", () => {
  const query = { following: "yes", media: "album" } as const;
  const next = pageParams(
    { ...query, before: post(5).created, last: uuid(5) },
    post(4),
  );
  const params = new URLSearchParams(next);
  expect(params.size).toBe(4);
  expect(feedQuery.parse(Object.fromEntries(params))).toEqual({
    ...query,
    before: post(4).created,
    last: uuid(4),
  });
});
it("appends unique rows in server order and stops at the end or a stalled cursor", () => {
  const { posts, more } = appendPage(data.posts, {
    ...data,
    posts: [post(4), post(3), post(3), post(2)],
  });
  expect(posts.map((p) => p.id)).toEqual([5, 4, 3, 2].map(uuid));
  expect(more).toBe(true);
  expect(appendPage(posts, data)).toEqual({ posts, more: false });
  expect(
    appendPage(posts, { ...data, posts: [post(1)], more: false }).more,
  ).toBe(false);
});
it("refuses to append failed, malformed or cross-session pages", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ data: {} }))
    .mockResolvedValueOnce(Response.json({ data: { ...data, me: uuid(99) } }))
    .mockResolvedValueOnce(Response.json({ data: { ...data, joined: false } }))
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetch);
  for (let i = 0; i < 4; i++)
    await expect(readPage("", data.me)).rejects.toThrow();
  const { signal } = new AbortController();
  expect(await readPage("media=album", data.me, signal)).toEqual(data);
  expect(fetch).toHaveBeenLastCalledWith("/api/v1/feed?media=album", {
    signal,
    cache: "no-store",
  });
});
it("links explicit and legacy communities, leaving standalone tagged posts unlabelled", () => {
  const community = { slug: "independent", title: "Independent music" };
  const posts = [
    { ...post(5), destination: community.slug, community },
    { ...post(4), destination: null, community },
    post(3),
    { ...post(2), destination: null },
  ];
  const html = renderToStaticMarkup(
    createElement(MemberFeed, {
      data: { ...data, posts },
      query: { following: "yes", media: "album" },
      handle: "luna",
    }),
  );
  const articles = html.match(/<article[\s\S]*?<\/article>/g)!;
  expect(articles).toHaveLength(4);
  for (const article of articles.slice(0, 2)) {
    expect(article).toContain('href="/communities/independent"');
    expect(article).toContain("Independent music");
  }
  for (const article of articles.slice(2)) {
    expect(article).not.toContain("/communities/");
    expect(article).not.toContain(">in<");
  }
  expect(html).toContain('href="/feed?media=album"');
  expect(html).toContain(
    'href="/feed?following=yes&amp;media=album&amp;before=',
  );
  expect(html).toContain("Older posts");
});
