import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HeaderLinks } from "@/components/navigation";

it("renders one accessible active profile avatar link with initial fallback", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderLinks, {
      state: "member",
      avatar: { owner: "owner", handle: "aarav" },
      current: "/profile/edit",
    }),
  );
  expect(html.match(/aria-label="My profile"/g)).toHaveLength(1);
  expect(html).toContain('href="/profile"');
  expect(html).toMatch(/aria-label="My profile"[^>]*aria-current="page"/);
  expect(html).toContain("size-11");
  expect(html).toContain(">A</span>");
  expect(html).toContain('href="/library"');
  expect(html).toContain('href="/taste"');
  expect(html).not.toContain('href="/communities"');
  expect(html).not.toContain('href="/feed/communities"');
});
it("keeps login and onboarding text, without a profile image", () => {
  for (const [state, link, label] of [
    ["guest", "/login", "Log in"],
    ["onboarding", "/onboarding", "Set up profile"],
  ] as const) {
    const html = renderToStaticMarkup(
      createElement(HeaderLinks, { state, current: "/" }),
    );
    expect(html).toContain('href="' + link + '"');
    expect(html).toContain(label);
    expect(html).not.toContain('aria-label="My profile"');
    expect(html).not.toContain("/api/v1/me/avatar");
  }
});

it("keeps Feed selected when viewing its Communities subpage", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderLinks, {
      state: "member",
      current: "/feed/communities",
    }),
  );
  expect(html).toMatch(
    /<a[^>]*aria-current="page"[^>]*href="\/feed"[^>]*>Feed<\/a>/,
  );
  expect(html).not.toContain(">Communities<");
});
