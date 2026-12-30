import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/(discover)/page";
import {
  CommunityRows,
  matchingCommunities,
} from "@/components/culture/community-results";
import { catalogSearch } from "@/components/culture/catalogue";
import { destination, via } from "@/lib/return-route";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it("searches the fixed community directory by name or description", () => {
  expect(matchingCommunities("")).toEqual(["movie", "tv", "album", "artist"]);
  expect(matchingCommunities(" FILM ")).toEqual(["movie"]);
  expect(matchingCommunities("tv series")).toEqual(["tv"]);
  expect(matchingCommunities("music releases")).toEqual(["album"]);
  expect(matchingCommunities("bands")).toEqual(["artist"]);
  expect(matchingCommunities("football")).toEqual([]);
});

it("renders joined topic links and unjoined directory links without leaking matches", () => {
  const data = {
    participating: true,
    communities: ["movie" as const],
    genres: ["Drama"],
    matches: [{ id: "member", handle: "private_match", shared: ["Drama"] }],
  };
  const html = renderToStaticMarkup(
    createElement(CommunityRows, {
      q: "",
      data,
    }),
  );
  expect(html).toContain("4 communities");
  expect(html).toContain('href="/feed?community=movie"');
  expect(html).toContain('href="/feed?community=tv"');
  expect(html).toContain("Joined · Open topic feed");
  expect(html).toContain("View community");
  expect(html).not.toContain("private_match");
  expect(html).not.toContain("Drama");
});

it("shows public topic descriptions without exposing membership when Feed participation is off", () => {
  const html = renderToStaticMarkup(
    createElement(CommunityRows, {
      q: "movie",
      data: { participating: false, communities: [] },
    }),
  );
  expect(html).not.toContain("Join the member feed first");
  expect(html).toContain('href="/feed?community=movie"');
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
