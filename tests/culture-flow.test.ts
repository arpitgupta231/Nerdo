import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Library } from "@/components/culture/library";
import { Catalogue } from "@/components/culture/catalogue";

vi.mock("@/components/culture/remote", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/culture/remote")>()),
  Remote: ({ children }: { children: (data: unknown) => ReactNode }) =>
    createElement(
      "div",
      { "data-results": true },
      children({ items: [], collections: [], total: 0, page: 1, pages: 0 }),
    ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
it.each(["diary", "collection"])(
  "keeps %s feedback outside the reloaded results",
  (view) => {
    const html = renderToStaticMarkup(
      createElement(Library, { view, page: 1, collectionId: "example" }),
    );
    expect(html).toMatch(/role="status"[^>]*><\/p><div data-results/);
  },
);
it("announces a completed empty movie search", () => {
  const html = renderToStaticMarkup(
    createElement(Catalogue, {
      kind: "movie",
      q: "Example",
      section: "search",
      page: 1,
    }),
  );
  expect(html).toMatch(/role="status"[^>]*>No titles found/);
  expect(html).toContain('href="/catalog?kind=movie"');
  expect(html).toContain("Clear search");
});

it("keeps a TV browse page distinct from an empty search", () => {
  const html = renderToStaticMarkup(
    createElement(Catalogue, {
      kind: "tv",
      section: "popular",
      page: 1,
      q: "",
    }),
  );
  expect(html).toContain("No titles here yet.");
  expect(html).not.toContain("Clear search");
});
