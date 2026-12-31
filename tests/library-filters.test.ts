import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Library } from "@/components/culture/library";
import { LibraryItem } from "@/components/culture/library-item";
import { libraryQuery } from "@/modules/library-validation";
import { destination } from "@/lib/return-route";
import { TasteSections } from "@/components/culture/taste-portrait";

it("keeps all six Library filters as links with a single current view", () => {
  const html = renderToStaticMarkup(
    createElement(Library, {
      view: "collection",
      collectionId: "fixture",
      page: 1,
    }),
  );
  for (const view of [
    "diary",
    "watchlist",
    "favourites",
    "ratings",
    "reviews",
    "collections",
  ]) {
    expect(html).toContain('href="/library?view=' + view + '"');
  }
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(
    /aria-current="page"[^>]*href="\/library\?view=collections"/,
  );
});

it("keeps current Taste matching selection accessible", () => {
  const html = renderToStaticMarkup(
    createElement(TasteSections, { active: "matching" }),
  );
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-current="page"[^>]*href="\/taste\?view=matching"/);
});

it("announces library loading while keeping filters available", () => {
  const html = renderToStaticMarkup(
    createElement(Library, { view: "diary", page: 1, collectionId: "" }),
  );
  expect(html).toContain('role="status"');
  expect(html).toContain("Loading your library");
  expect(html).toContain('href="/library?view=watchlist"');
});

it("preserves media and sorting through navigation while resetting the page", () => {
  const html = renderToStaticMarkup(
    createElement(Library, {
      view: "diary",
      media: "album",
      sort: "highest",
      page: 3,
      collectionId: "",
    }),
  );
  expect(html).toContain(
    'href="/library?view=diary&amp;media=tv&amp;sort=highest"',
  );
  expect(html).toContain(
    'href="/library?view=reviews&amp;media=album&amp;sort=highest"',
  );
  expect(html).toContain('href="/library?view=diary&amp;sort=highest"');
  expect(html).toContain("Listen later");
  expect(html).not.toContain("page=3");
});

it("validates library filters and their return paths", () => {
  const query = (s: string) =>
    libraryQuery(new Request("https://example.test/api/v1/library?" + s));
  for (const media of ["movie", "tv", "album"]) {
    for (const sort of ["recent", "oldest", "highest", "lowest", "title"]) {
      const filters = "view=all&media=" + media + "&sort=" + sort;
      expect(query(filters)).toEqual({ view: "all", media, sort, page: 1 });
      expect(destination("/library?" + filters)).toBe("/library?" + filters);
    }
  }
  for (const filters of [
    "media=game",
    "media=album&media=movie",
    "sort=unchecked",
  ]) {
    expect(() => query(filters)).toThrow();
    expect(destination("/library?" + filters)).toBeUndefined();
  }
});

it("keeps album review text inside a closed disclosure and offers version history", () => {
  const html = renderToStaticMarkup(
    createElement(LibraryItem, {
      view: "reviews",
      collectionId: "",
      saved: () => {},
      row: {
        title: {
          kind: "album",
          title: "Record",
          artists: ["Duo"],
          id: "fixture",
          date: "2020",
          poster: null,
          backdrop: null,
          overview: "",
          genres: [],
          directors: [],
          cast: [],
          average: null,
          ratingCount: 0,
        },
        rating: 4.5,
        review: "Hidden ending",
        spoiler: true,
        favourite: true,
        watchlist: false,
        date: null,
        loggedAt: null,
        note: null,
        diaryId: null,
      },
    }),
  );
  expect(html).toContain("Album · 2020 · Duo");
  expect(html).toContain('href="/catalog/fixture"');
  expect(html).toMatch(
    /<details><summary[^>]*>Reveal spoiler review<\/summary><p[^>]*>Hidden ending<\/p><\/details>/,
  );
  expect(html).toContain("Review history");
});
