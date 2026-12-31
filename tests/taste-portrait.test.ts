import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TastePortrait } from "@/components/culture/taste-portrait";
import { buildTastePortrait } from "@/modules/taste";

function render(rows: Parameters<typeof buildTastePortrait>[0]) {
  return renderToStaticMarkup(
    createElement(TastePortrait, {
      username: "fixture",
      portrait: buildTastePortrait(rows),
    }),
  );
}
const row = {
  title: { id: "test-title", name: "Fixture film" },
  genres: ["Drama"],
  directors: [],
  plays: 2,
  favourite: false,
  rating: 4.5,
};

it("distinguishes same-name titles when linking to Taste evidence", () => {
  const html = render([
    {
      ...row,
      title: { id: "a", name: "Echo", kind: "movie", date: "1999-01-01" },
    },
    {
      ...row,
      title: { id: "b", name: "Echo", kind: "tv", date: "2020-05-04" },
    },
  ]);
  expect(html).toContain("Echo (Movie, 1999)");
  expect(html).toContain("Echo (TV, 2020)");
});

it("offers a starting point without pretending an empty library has a taste profile", () => {
  const html = render([]);
  expect(html).toContain("Find a title");
  expect(html).toContain("Only you");
  expect(html).not.toContain("Explore your library");
  expect(html).not.toContain(">Genres</h2>");
});

it("renders inspectable title evidence, not a score or a broad claim from one film", () => {
  const html = render([row]);
  expect(html).toContain("One title is a starting point");
  expect(html).toContain('href="/catalog/test-title"');
  expect(html).toContain("rated 4.5/5 · logged twice");
  expect(html).toContain("No director pattern to show yet");
  expect(html).not.toContain("4.50");
  expect(html).not.toContain("recurring pattern");
});

it("marks conflicting reactions without exposing a standalone negative ranking", () => {
  const html = render([
    row,
    { ...row, title: { id: "low", name: "Low example" }, rating: 2, plays: 0 },
  ]);
  expect(html).toContain("A different reaction");
  expect(html).toContain("Low example");
  expect(html).toContain("rated 2/5");
});

it("leads with a real shared pattern and does not invent an endorsement for diary-only titles", () => {
  const pair = [row, { ...row, title: { id: "two", name: "Second film" } }];
  const favourites = render(pair.map((x) => ({ ...x, favourite: true })));
  expect(favourites).toContain("You marked both");
  expect(favourites).toContain("Both are in");
  expect(favourites).toContain("<strong>Drama</strong>");
  const diary = render(pair.map((x) => ({ ...x, rating: null })));
  expect(diary).toContain("more than once");
  expect(diary).not.toContain("You marked both");
  expect(diary).not.toContain("at least four stars");
});

it("links to library activity and counts repeat viewings separately from supporting titles", () => {
  const html = render([row]);
  expect(html).toMatch(
    /href="\/library\?view=diary"[^>]*><span[^>]*>2<\/span>/,
  );
  expect(html).toContain('href="/library?view=ratings"');
  expect(html).toContain('href="/library?view=favourites"');
  expect(html).toContain('href="/taste?view=matching"');
  expect(html).toContain("space-y-8 sm:space-y-7");
  expect(html).toContain("gap-10 sm:gap-8");
  expect(html).toContain("1 title");
  expect(html).not.toContain("2 titles");
});

it("shows private album evidence, genre frequency and links to the filtered diary", () => {
  const html = render([
    {
      ...row,
      title: { id: "record", name: "Blue", kind: "album", date: "1999" },
      artists: ["Luna"],
      reviewed: true,
      genres: ["Jazz"],
    },
  ]);
  for (const fragment of [
    "Blue (Album, 1999)",
    "Luna",
    "1990s",
    "Most logged genres",
    "2 logs",
    "100%",
    "reviewed",
    "/library?view=reviews",
    "/library?view=diary&amp;media=album",
    "/catalog/record",
    "Titles by star rating",
  ]) {
    expect(html).toContain(fragment);
  }
});
