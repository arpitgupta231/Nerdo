import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import {
  Communities,
  CommunityInfo,
  TasteMatching,
} from "@/components/communities";
import { registryFixture } from "./community-fixtures";
import {
  genres,
  type Discovery,
  type Genre,
} from "@/modules/discovery-contract";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

function fixture(overrides: Partial<Discovery>): Discovery {
  return {
    participating: true,
    communities: [],
    genres: [],
    matches: [],
    ...overrides,
  };
}

function render(overrides: Partial<Discovery> = {}) {
  return renderToStaticMarkup(
    createElement(Communities, {
      data: {
        participating: overrides.participating ?? true,
        items: registryFixture,
        joined: overrides.communities ?? [],
      },
    }),
  );
}

function renderMatching(
  overrides: Partial<Discovery> = {},
  suggestions: Genre[] = [],
) {
  return renderToStaticMarkup(
    createElement(TasteMatching, { data: fixture(overrides), suggestions }),
  );
}

it("opens the community directory before participation without enrolling the member", () => {
  const html = render({ participating: false });
  const matching = renderMatching({ participating: false }, ["Comedy"]);
  expect(html).toContain('href="/communities/movie"');
  expect(html).toContain("shares your handle");
  expect(html).toContain('aria-label="Join Movies"');
  expect(html).not.toContain("Comedy");
  expect(matching).not.toContain("Comedy");
  expect(matching).not.toContain("<button");
});

it("links every topic, labels each action and explains visibility before joining", () => {
  const html = render({ communities: ["artist", "tv"] });
  for (const topic of ["artist", "tv", "album", "movie"])
    expect(html).toContain('href="/communities/' + topic + '"');
  for (const action of [
    "Leave Artists",
    "Leave TV shows",
    "Join Albums",
    "Join Movies",
  ]) {
    expect(html).toContain('aria-label="' + action + '"');
  }
  expect(html).toContain("<strong>Post to</strong>");
  expect(html).toContain("Leaving removes your posts from the topic.");
  expect(html).toContain("If you rejoin, only your new posts");
  expect(html).toContain('href="/taste?view=matching"');
  expect(html).not.toContain("Choose up to five genres");
  expect(html).not.toContain("Edit genres");
  expect(html).toContain('aria-label="Feed sections"');
  expect(html).toContain("<details");
  expect(html).toContain("Your communities");
  for (const slug of ["movie", "tv", "artist", "album"])
    expect(html).toContain('id="community-' + slug + '"');
});

it("keeps matching off and leaves every genre unselected, even with Taste suggestions", () => {
  const html = renderMatching({}, ["Drama", "Comedy"]);
  expect(html).toMatch(
    /<h2 [^>]*id="matches"[^>]*tabindex="-1"[^>]*>Taste matching/,
  );
  expect(html).toContain("From your private Taste · Drama, Comedy");
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(genres.length);
  expect(html).toMatch(/<button [^>]*disabled=""[^>]*>Turn on matching/);
  expect(html).not.toContain("No matches yet");
  expect(html).toContain("Your library and ratings stay private.");
  expect(html).toContain("changing theirs");
});

it("gives opted-in members controls to edit or turn matching off even without results", () => {
  const html = renderMatching({ genres: ["Comedy"] });
  expect(html).toContain("Edit genres");
  expect(html).toContain("Turn off matching");
  expect(html).toContain("No matches yet");
  expect(html).not.toContain("Turn on matching");
});

it("shows the reason for a match and links to the corresponding internal member feed", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  const html = renderMatching({
    genres: ["Comedy", "Documentary", "Drama"],
    matches: [{ id, handle: "sunrise", shared: ["Drama", "Comedy"] }],
  });
  expect(html).toContain('href="/u/sunrise"');
  expect(html).toContain("@sunrise");
  expect(html).toContain("You both picked Drama, Comedy</span>");
  expect(html).not.toContain("No matches yet");
});

it("places the compact membership action before the description and collapses extended details", () => {
  const html = renderToStaticMarkup(
    createElement(CommunityInfo, {
      topic: "album",
      record: registryFixture[2],
      joined: false,
      participating: false,
      compact: true,
    }),
  );
  expect(html).toContain('aria-label="Join Albums"');
  expect(html).toContain(">Join</button>");
  expect(html.indexOf('aria-label="Join Albums"')).toBeLessThan(
    html.indexOf("Full-length releases"),
  );
  expect(html).toContain("Joining also lists your handle");
  expect(html).toContain('<details class="group">');
  expect(html).toContain("Read more");
  expect(html).toContain("Read less");
  expect(html.indexOf("<summary")).toBeLessThan(
    html.indexOf("Community activity"),
  );
  expect(html.indexOf("Community guidelines")).toBeLessThan(
    html.indexOf("</details>"),
  );
  expect(html).toContain("Stay on topic.");
});

it("keeps desktop membership labels and guidelines expanded", () => {
  const html = renderToStaticMarkup(
    createElement(CommunityInfo, {
      topic: "album",
      record: registryFixture[2],
      joined: true,
      participating: true,
    }),
  );
  expect(html).toContain('aria-label="Leave Albums"');
  expect(html).toContain("Leave community");
  expect(html).toContain("Community activity");
  expect(html).toContain("Community guidelines");
  expect(html).not.toContain("<details");
});
