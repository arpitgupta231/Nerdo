import { renderToStaticMarkup } from "react-dom/server";
import { it, expect, vi } from "vitest";
import Page from "@/app/catalog/(discover)/page";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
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

it.each(["artist", "release-group"])(
  "allows blank %s searches to reset results",
  async (kind) => {
    for (const q of ["", " ", "   "]) {
      const html = renderToStaticMarkup(
        await Page({ searchParams: Promise.resolve({ kind, q }) }),
      );
      const input = html.match(/<input[^>]*type="search"[^>]*>/)?.[0] ?? "";
      expect(input).toContain('value=""');
      expect(input).not.toMatch(/\b(required|minlength)\b/i);
      const pattern = new RegExp(
        "^(?:" + input.match(/pattern="([^"]+)"/)?.[1] + ")$",
        "u",
      );
      expect(pattern.test(q)).toBe(true);
      expect(pattern.test("a")).toBe(false);
      expect(pattern.test(" a ")).toBe(false);
      expect(pattern.test(" a b ")).toBe(true);
      expect(pattern.test("ab")).toBe(true);
      expect(html).toContain("Enter at least two characters");
      expect(html).not.toContain("Results for");
      if (kind === "release-group")
        expect(html).toContain("Loading top albums");
      else {
        expect(html).toContain("Enter at least two characters to search by");
        expect(html).not.toContain("Trending artists");
        expect(html).not.toContain("Loading top tracks");
      }
    }
  },
);
