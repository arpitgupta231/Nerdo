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
    "/catalog?kind=release-group",
  ])
    expect(html).toContain('href="' + href + '"');
  expect(html).not.toContain('href="/signup"');
});
it.each(["/", "/catalog", "/library", "/feed"])(
  "keeps attribution and limits the expanded footer to home (%s)",
  (route) => {
    path.mockReturnValue(route);
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(html).toContain('aria-label="Credits"');
    expect(html.includes('aria-label="Footer"')).toBe(route === "/");
  },
);
