import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HeaderLinks } from "@/components/navigation";

it("renders one accessible active profile avatar link with initial fallback", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderLinks, {
      state: "member",
      avatar: { owner: "private-test-owner", handle: "aarav" },
      current: "/profile/edit",
    }),
  );
  expect(html.match(/aria-label="My profile"/g)).toHaveLength(1);
  expect(html).toContain('href="/profile"');
  expect(html).toMatch(/aria-label="My profile"[^>]*aria-current="page"/);
  expect(html).toContain("size-11");
  expect(html).toContain(">A</span>");
  expect(html.match(/<img\b/g)).toHaveLength(1);
  expect(html).toContain('src="/api/v1/me/avatar"');
  expect(html).not.toContain("private-test-owner");
  expect(html).not.toContain("/_next/image");
  expect(html).toContain('href="/library"');
  expect(html).toContain('href="/taste"');
  expect(html).toContain('href="/communities"');
});
it("keeps the avatar inactive outside Profile and handles an absent identity", () => {
  const html = renderToStaticMarkup(
    createElement(HeaderLinks, { state: "member", current: "/library" }),
  );
  expect(html).toMatch(/aria-label="My profile"[^>]*>/);
  expect(html).not.toMatch(/aria-label="My profile"[^>]*aria-current/);
  expect(html).toContain(">?</span>");
  expect(html).not.toContain("/api/v1/me/avatar");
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
