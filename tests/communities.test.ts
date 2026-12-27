import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Communities } from "@/components/communities";
import {
  genres,
  type Discovery,
  type Genre,
} from "@/modules/discovery-contract";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

function render(overrides: Partial<Discovery> = {}, suggestions: Genre[] = []) {
  return renderToStaticMarkup(
    createElement(Communities, {
      data: {
        participating: true,
        communities: [],
        genres: [],
        matches: [],
        ...overrides,
      },
      suggestions,
    }),
  );
}

it("requires opting into Feed before joining topics or viewing taste suggestions", () => {
  const html = render({ participating: false }, ["Comedy"]);
  expect(html).toContain('href="/feed"');
  expect(html).toContain("shares your handle");
  expect(html).not.toContain("Comedy");
  expect(html).not.toContain("<button");
});

it("links only joined topics, labels each action and explains visibility before joining", () => {
  const html = render({ communities: ["artist", "tv"] });
  expect(html).toContain('href="/feed?community=artist"');
  expect(html).toContain('href="/feed?community=tv"');
  expect(html).not.toContain("community=album");
  expect(html).not.toContain("community=movie");
  for (const action of [
    "Leave Artists",
    "Leave TV shows",
    "Join Albums",
    "Join Movies",
  ]) {
    expect(html).toContain('aria-label="' + action + '"');
  }
  expect(html).toContain("share with <strong>Members</strong>");
  expect(html).toContain("Leaving removes your posts from the topic.");
  expect(html).toContain("If you rejoin, only your new posts");
});

it("keeps matching off and leaves every genre unselected, even with Taste suggestions", () => {
  const html = render({ communities: ["movie"] }, ["Drama", "Comedy"]);
  expect(html).toMatch(
    /<h2 [^>]*id="matches"[^>]*tabindex="-1"[^>]*>Taste matches/,
  );
  expect(html).toContain("From your private Taste · Drama, Comedy");
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(genres.length);
  expect(html).toMatch(/<button [^>]*disabled=""[^>]*>Turn on matching/);
  expect(html).not.toContain("No matches yet");
  expect(html).toContain("Your library and ratings stay private.");
  expect(html).toContain("changing theirs");
});

it("gives opted-in members controls to edit or turn matching off even without results", () => {
  const html = render({ genres: ["Comedy"] });
  expect(html).toContain("Edit genres");
  expect(html).toContain("Turn off matching");
  expect(html).toContain("No matches yet");
  expect(html).not.toContain("Turn on matching");
});

it("shows the reason for a match and links to the corresponding internal member feed", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  const html = render({
    genres: ["Comedy", "Documentary", "Drama"],
    matches: [{ id, handle: "sunrise", shared: ["Drama", "Comedy"] }],
  });
  expect(html).toContain('href="/feed?member=' + id + '"');
  expect(html).toContain("@sunrise");
  expect(html).toContain("You both picked Drama, Comedy</span>");
  expect(html).not.toContain("No matches yet");
});
