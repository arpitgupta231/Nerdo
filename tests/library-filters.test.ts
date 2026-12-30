import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Library } from "@/components/culture/library";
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
