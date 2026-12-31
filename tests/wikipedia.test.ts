import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  fetchWikipediaIntro,
  createWikipediaArtist,
} from "@/providers/wikipedia";
import {
  wikipediaTitle,
  shortIntro,
  wikipediaIntro,
  wikipediaLicense,
} from "@/modules/wikipedia-contract";
import {
  WikipediaExcerpt,
  ArtistIntroduction,
} from "@/components/culture/wikipedia-intro";
import { GET } from "@/app/api/v1/music/wikipedia-artist/route";
const article = "https://en.wikipedia.org/wiki/Fixture_artist";
const match = {
  itemId: "Q123",
  wikipedia: article,
  description: "Verified artist",
};
const text =
  "Fixture artist is a musician. The artist performs alternative pop.";
const page = {
  ns: 0,
  title: "Fixture artist",
  pageid: 35,
  lastrevid: 53,
  pageprops: { wikibase_item: "Q123" },
  revisions: [{ revid: 53 }],
  extract: text,
};
const response = (entries: unknown[] = [page], license = wikipediaLicense) =>
  Response.json({ query: { rightsinfo: { url: license }, pages: entries } });
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("requires an exact safe English article title and fetches bounded plain text", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response());
  const intro = await fetchWikipediaIntro("42", match, fetcher);
  expect(intro).toEqual({
    artistId: "42",
    itemId: "Q123",
    article,
    title: "Fixture artist",
    revision: "53",
    text,
  });
  expect(wikipediaIntro.safeParse(intro).success).toBe(true);
  const [input, options] = fetcher.mock.calls[0];
  const url = new URL(String(input));
  expect(url.origin + url.pathname).toBe("https://en.wikipedia.org/w/api.php");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    action: "query",
    titles: "Fixture artist",
    prop: "extracts|pageprops|revisions|info",
    ppprop: "wikibase_item|disambiguation",
    exintro: "1",
    explaintext: "1",
    exsentences: "2",
    rvprop: "ids",
    siprop: "rightsinfo",
  });
  expect(url.searchParams.has("redirects")).toBe(false);
  expect(options).toMatchObject({
    headers: { "User-Agent": "Nerdo/0.1.0 (supportnerdo@gmail.com)" },
    redirect: "error",
    cache: "no-store",
    signal: expect.any(AbortSignal),
  });
});
it("suppresses ambiguous pages, unrelated identities, bad revisions, wrong licenses and quotes", async () => {
  for (const entries of [
    [],
    [page, page],
    [{ ...page, ns: 1 }],
    [{ ...page, title: "Another artist" }],
    [{ ...page, pageprops: { wikibase_item: "Q124" } }],
    [{ ...page, pageprops: { wikibase_item: "Q123", disambiguation: "" } }],
    [{ ...page, redirect: true }],
    [{ ...page, missing: true }],
    [{ ...page, lastrevid: 54 }],
    [{ ...page, extract: 'Fixture artist said "quoted third-party text".' }],
    [{ ...page, extract: "Fixture artist incomplete phrase" }],
  ]) {
    await expect(
      fetchWikipediaIntro("42", match, async () => response(entries)),
    ).rejects.toThrow();
  }
  await expect(
    fetchWikipediaIntro("42", match, async () =>
      response([page], "https://example.invalid/license"),
    ),
  ).rejects.toThrow();
  for (const url of [
    "https://evil.invalid/wiki/Fixture",
    "https://en.wikipedia.org/wiki/A%7CB",
    "https://en.wikipedia.org/wiki/Talk:Fixture",
    "https://en.wikipedia.org/wiki/Fixture?title=Other",
  ]) {
    const fetcher = vi.fn();
    expect(wikipediaTitle(url)).toBeNull();
    await expect(
      fetchWikipediaIntro("42", { ...match, wikipedia: url }, fetcher),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  }
  expect(shortIntro(text + " A third sentence is not retained.")).toBe(text);
  expect(shortIntro("x".repeat(501) + ".")).toBeNull();
});
it("uses exact provider admission and honours longer retry-after without retrying", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    );
  const release = vi.fn(async () => {});
  const gate = {
    music: vi.fn(async () => ({ release })),
    tmdb: vi.fn(),
    pauseTmdb: vi.fn(),
  };
  const resolve = vi.fn(async () => match);
  const load = createWikipediaArtist(fetcher, resolve, () => gate);
  await expect(load("42")).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(119999);
  await expect(load("43")).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(resolve).toHaveBeenCalledTimes(1);
  expect(gate.music).toHaveBeenCalledWith("wikipedia");
  expect(release).toHaveBeenCalledWith(120000);
});
it("returns private no-store and rejects malformed or mixed IDs before enrichment", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  for (const q of [
    "id=01",
    "id=9007199254740992",
    "id=42&id=43",
    "id=42&url=https://evil.invalid",
    "q=artist",
  ]) {
    expect(
      (
        await GET(
          new Request("http://localhost/api/v1/music/wikipedia-artist?" + q),
        )
      ).status,
    ).toBe(400);
  }
  expect(fetcher).not.toHaveBeenCalled();
});
it("renders the source, exact revision, same-license notice and safe fallback", async () => {
  const intro = await fetchWikipediaIntro("42", match, async () => response());
  const html = renderToStaticMarkup(createElement(WikipediaExcerpt, { intro }));
  for (const label of [
    "Wikipedia contributors",
    "Source revision",
    "CC BY-SA 4.0",
    "Shortened plain-text excerpt; formatting changed.",
  ])
    expect(html).toContain(label);
  expect(html).toContain('href="' + article + '"');
  expect(html).toContain(
    'href="https://en.wikipedia.org/w/index.php?oldid=53"',
  );
  expect(html).toContain('href="' + wikipediaLicense + '"');
  const fallback = renderToStaticMarkup(
    createElement(ArtistIntroduction, { id: "42", fallback: match }),
  );
  expect(fallback).toContain(match.description);
  expect(fallback).toContain('href="' + article + '"');
});
