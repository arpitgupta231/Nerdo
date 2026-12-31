import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Catalogue, catalogSearch } from "@/components/culture/catalogue";
import { TitleDetails } from "@/components/culture/details";
import type { CatalogDetail } from "@/modules/catalog-contract";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const title: CatalogDetail = {
  id: "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6",
  kind: "tv",
  title: "The crossing",
  date: "2022-05-01",
  overview: "",
  poster: null,
  backdrop: null,
  cast: [],
  directors: [],
  genres: ["Animation"],
  average: 4.5,
  ratingCount: 12,
  classification: "anime",
  descriptionSource: { provider: "tmdb", kind: "tv", id: "19" },
};

vi.mock("@/components/culture/remote", () => ({
  Remote: ({
    path,
    children,
  }: {
    path: string;
    children: (data: unknown) => ReactNode;
  }) => {
    if (path === "discover/charts/albums")
      return children({
        storefront: "IN",
        albums: [
          {
            rank: 1,
            id: "53",
            name: "Example album",
            artist: "Example artist",
            url: "https://music.apple.com/in/album/example/53",
          },
        ],
      });
    if (path === "discover/charts/tracks")
      return children({
        storefront: "IN",
        tracks: [
          {
            rank: 1,
            id: "61",
            name: "Chart song",
            artist: "Chart musician",
            url: "https://music.apple.com/in/album/chart/53?i=61",
          },
        ],
      });
    if (path.startsWith("library?")) return createElement("p", null, path);
    if (path.startsWith("catalog?"))
      return children({ items: [title], page: 1, pages: 1 });
    return children(title);
  },
}));

it("keeps a classified series on the existing TV, library and post paths", () => {
  const list = renderToStaticMarkup(
    createElement(Catalogue, {
      kind: "tv",
      section: "search",
      q: "crossing",
      page: 1,
    }),
  );
  expect(list).toContain("TV · Anime · 2022");
  expect(list).toContain("Overview");
  expect(list).toContain('href="/catalog"');
  expect(list).toContain("/catalog/" + title.id + "?from=");
  expect(list).not.toMatch(/kind=anime|wikidata/i);
  const page = renderToStaticMarkup(
    createElement(TitleDetails, {
      id: title.id,
      back: "/catalog?kind=tv&q=crossing",
    }),
  );
  expect(page).toContain("TV show · Anime · 2022-05-01");
  expect(page).toContain("4.5 / 5 · 12 Nerdo ratings");
  expect(page).toContain("/feed?kind=title&amp;id=" + title.id);
  expect(page).toContain("library?id=" + title.id);
  expect(page).toContain("No synopsis available.");
  expect(page).toContain("Back to results");
});

it("features the first browse item once and preserves the original section", () => {
  const render = (page: number) =>
    renderToStaticMarkup(
      createElement(Catalogue, { kind: "tv", section: "popular", q: "", page }),
    );
  const first = render(1);
  expect(first.match(/The crossing/g)).toHaveLength(1);
  expect(first).toContain("View details");
  expect(first).toContain(
    "/catalog/" +
      title.id +
      "?from=" +
      encodeURIComponent("/catalog?kind=tv&section=popular&page=1"),
  );
  expect(render(2)).not.toContain("View details");
});

it.each([
  ["tv", " A & B + # ", "/catalog?kind=tv&q=A+%26+B+%2B+%23"],
  ["artist", "Miles", "/catalog?kind=artist&q=Miles"],
  ["movie", "   ", "/catalog?kind=movie&q="],
] as const)(
  "resets pagination and preserves the %s search destination",
  (kind, value, href) => {
    const search = catalogSearch(
      { kind, q: "old", section: "popular", page: 4 },
      value,
    );
    expect(search.href).toBe(href);
    expect(search.results).toEqual({
      kind,
      q: value.trim(),
      section: value.trim() ? "search" : "trending",
      page: 1,
    });
  },
);
it("renders provider-independent Discover shelves with accurate chart rank and no source selector", () => {
  const html = renderToStaticMarkup(
    createElement(Catalogue, {
      kind: "movie",
      section: "trending",
      q: "",
      page: 1,
      overview: true,
    }),
  );
  for (const label of [
    "Trending films",
    "Trending TV",
    "Top albums",
    "Top tracks",
    "Trending on Nerdo",
    "We’ll need a few more ratings before trends can appear.",
    "Example album",
    "Example artist",
    "Chart musician",
    "Chart song",
    "Apple Music · India",
  ])
    expect(html).toContain(label);
  expect(html).toContain('href="/catalog/music/itunes/album/53"');
  expect(html).toContain('href="/catalog/' + title.id + '"');
  expect(html).toContain('href="/catalog?kind=movie&amp;section=trending"');
  expect(html).toContain('href="/catalog?kind=tv&amp;section=trending"');
  expect(html).toContain('href="https://music.apple.com/in/album/example/53"');
  expect(html).toContain('aria-label="View Example album on Apple Music"');
  expect(html).toContain(
    'href="https://music.apple.com/in/album/chart/53?i=61"',
  );
  expect(html).toContain('aria-label="View Chart song on Apple Music"');
  expect(html).not.toContain("Trending artists");
  expect(html).not.toContain("Last.fm");
  expect(html).not.toContain("Music source");
  expect(html).not.toContain("source=musicbrainz");
  expect(html).not.toContain("artwork");
});
