import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import Page from "@/app/catalog/page";
it.each([
  ["artist", "artists"],
  ["release-group", "albums"],
])("renders the Discover %s search", async (kind, label) => {
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve({ kind }) }),
  );
  expect(html).toContain('aria-label="Search ' + label + '"');
  expect(html).toContain('name="kind" value="' + kind + '"');
  expect(html).toContain("Enter at least two characters");
  expect(html).toContain("Movies");
  expect(html).toContain("TV shows");
  expect(html).not.toContain("trending</");
});
