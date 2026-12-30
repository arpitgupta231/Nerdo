import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Home from "@/app/page";
import { SiteFooter } from "@/components/site-footer";

const path = vi.hoisted(() => vi.fn(() => "/"));
vi.mock("next/navigation", () => ({ usePathname: path }));
it("keeps discovery and the account fallback available before session resolution", () => {
  const html = renderToStaticMarkup(createElement(Home));
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  for (const href of [
    "/catalog",
    "/profile",
    "/library?view=diary",
    "/taste",
    "/catalog?kind=movie",
    "/catalog?kind=tv",
    "/catalog?kind=artist",
    "/catalog?kind=release-group",
    "/feed/communities",
  ])
    expect(html).toContain('href="' + href + '"');
  expect(html).not.toContain('href="/signup"');
  expect(html).toContain("gap-10 pt-5 pb-10 sm:gap-8");
  expect(html).toContain("max-sm:gap-y-3 max-sm:py-6");
});
it.each([
  "/",
  "/catalog",
  "/library",
  "/feed",
  "/taste",
  "/profile",
  "/login",
  "/signup",
])(
  "limits footer credits and the expanded navigation to home (%s)",
  (route) => {
    path.mockReturnValue(route);
    const html = renderToStaticMarkup(createElement(SiteFooter));
    const count = route === "/" ? 1 : 0;
    expect(html.match(/aria-label="Credits"/g) ?? []).toHaveLength(count);
    expect(html.match(/src="\/tmdb\.svg"/g) ?? []).toHaveLength(count);
    expect(html.match(/>Credits<\/h2>/g) ?? []).toHaveLength(count);
    expect(
      html.split(
        "This product uses the TMDB API but is not endorsed or certified by TMDB.",
      ),
    ).toHaveLength(count + 1);
    expect(html.includes('aria-label="Footer"')).toBe(route === "/");
  },
);
