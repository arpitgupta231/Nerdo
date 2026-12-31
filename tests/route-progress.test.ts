import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import DiscoverLoading from "@/app/catalog/(discover)/loading";
import { FeedLoading } from "@/components/feed-loading";
import { MemberLoading } from "@/components/member-loading";
import { RouteProgress } from "@/components/route-progress";

it("starts idle and exposes no invented route percentage", () => {
  const html = renderToStaticMarkup(createElement(RouteProgress));
  expect(html).toContain('role="progressbar"');
  expect(html).toContain('aria-label="Loading page"');
  expect(html).toContain('data-pending="false"');
  expect(html).not.toContain("aria-valuenow");
});

it.each([
  ["feed", createElement(FeedLoading)],
  ["Discover", createElement(DiscoverLoading)],
  ["your taste", createElement(MemberLoading, { page: "taste" })],
  ["communities", createElement(MemberLoading, { page: "communities" })],
] as const)(
  "announces %s while keeping placeholder shapes decorative",
  (name, fallback) => {
    const html = renderToStaticMarkup(fallback);
    expect(html).toContain("data-route-loading");
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading " + name + "…");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("motion-safe:animate-pulse");
  },
);
