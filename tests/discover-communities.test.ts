import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/(discover)/page";
import { CommunityRows } from "@/components/culture/community-results";
import { catalogSearch } from "@/components/culture/catalogue";
import { destination, via } from "@/lib/return-route";
import { communityFixture, registryFixture } from "./community-fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it("renders joined topic links and unjoined directory links without leaking matches", () => {
  const data = {
    participating: true,
    joined: ["movie"],
    items: [
      ...registryFixture,
      communityFixture("indie-cinema", "Indie cinema"),
    ],
    genres: ["Drama"],
    matches: [{ id: "member", handle: "private_match", shared: ["Drama"] }],
  };
  const html = renderToStaticMarkup(
    createElement(CommunityRows, {
      q: "",
      data,
    }),
  );
  expect(html).toContain("5 communities");
  expect(html).toContain('href="/communities/indie-cinema"');
  expect(html).toContain('href="/communities/movie"');
  expect(html).toContain('href="/communities/tv"');
  expect(html).toContain("Joined · Open topic feed");
  expect(html).toContain("View community");
  expect(html).not.toContain("private_match");
  expect(html).not.toContain("Drama");
});

it("shows public topic descriptions without exposing membership when Feed participation is off", () => {
  const html = renderToStaticMarkup(
    createElement(CommunityRows, {
      q: "movie",
      data: {
        participating: false,
        joined: [],
        items: registryFixture.filter((item) => item.slug === "movie"),
      },
    }),
  );
  expect(html).not.toContain("Join the member feed first");
  expect(html).toContain('href="/communities/movie"');
  expect(html).toContain("View community");
  expect(html).not.toContain("Joined · Open topic feed");
});

it("renders community search in Discover without media trends or providers", async () => {
  const html = renderToStaticMarkup(
    await Page({
      searchParams: Promise.resolve({ kind: "community", q: "tv" }),
    }),
  );
  expect(html).toContain('aria-label="Search communities"');
  expect(html).toContain('name="kind" value="community"');
  expect(html).toContain("Communities");
  expect(html).toContain("Loading communities");
  expect(html).not.toContain("Music source");
  expect(html).not.toContain(">trending<");
  expect(html).not.toContain('aria-label="Credits"');
});

it("encodes a community search through the same router and resets page", () => {
  expect(
    catalogSearch(
      { kind: "community", q: "", section: "trending", page: 7 },
      " TV series ",
    ),
  ).toMatchObject({
    href: "/catalog?kind=community&q=TV+series",
    results: { kind: "community", q: "TV series", section: "search", page: 1 },
  });
});

it("returns to the same community query after login or onboarding", () => {
  const target = "/catalog?kind=community&q=TV+series";
  expect(destination(target)).toBe(target);
  expect(via("/login", target)).toBe(
    "/login?returnTo=" + encodeURIComponent(target),
  );
  expect(via("/onboarding", target)).toBe(
    "/onboarding?returnTo=" + encodeURIComponent(target),
  );
});
