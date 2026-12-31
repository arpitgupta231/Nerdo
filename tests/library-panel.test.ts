import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ActivityForms, Personal } from "@/components/culture/personal";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
it("shows the selected audience for new and linked reviews and preserves private saves", () => {
  const editor = (
    review: string | null,
    reviewAudience: "members" | "mutuals" | "private" | null,
  ) =>
    renderToStaticMarkup(
      createElement(ActivityForms, {
        group: "fixture",
        entry: { review, spoiler: false, reviewAudience },
        patch: vi.fn(),
        add: vi.fn(),
      }),
    );
  expect(editor(null, "members")).toContain('value="members" selected=""');
  expect(editor(null, "members")).toContain("Only me");
  expect(editor(null, "members")).toContain(">Post</button>");
  expect(editor(null, null)).not.toContain('name="reviewAudience"');
  expect(editor(null, null)).toContain(">Save privately</button>");
  expect(editor(null, null)).toContain('href="/feed"');
  expect(editor("Legacy", null)).toContain("Only you");
  expect(editor("Legacy", null)).not.toContain(">Post</button>");
  expect(editor("Shared", "private")).toContain(">Save privately</button>");
  expect(editor("Shared", "private")).toContain("/profile?view=posts");
  expect(editor("Shared", "private")).toContain("Feed · Only me");
  expect(editor("Shared", "private")).toContain('value="private" selected=""');
  expect(editor("Shared", "mutuals")).toContain('value="mutuals" selected=""');
  expect(editor("Shared", "mutuals")).toContain(">Post</button>");
  expect(editor("Shared", "members")).toContain('aria-label="Review audience"');
  expect(editor("Legacy", null)).not.toContain('name="reviewAudience"');
});
function panel(rating: number | null) {
  return renderToStaticMarkup(
    createElement(Personal, {
      id: "fixture",
      initial: {
        entry: {
          rating,
          favourite: true,
          watchlist: false,
          review: "Private review",
          spoiler: true,
        },
        collections: [],
      },
      onUpdate: () => {},
    }),
  );
}
it("labels every half-step and exposes the saved selection", () => {
  const html = panel(4.5);
  for (let n = 1; n <= 10; n++)
    expect(html).toContain('aria-label="' + n / 2 + ' out of 5 stars"');
  expect(html).toMatch(/<input[^>]*checked=""[^>]*value="4.5"/);
  expect(html).toContain('aria-label="Clear rating"');
  expect(panel(null)).not.toContain('aria-label="Clear rating"');
});
it("starts with three closed disclosures in one exclusive group", () => {
  const html = panel(null);
  expect(html.match(/<details[^>]*name="library-fixture"/g)).toHaveLength(3);
  expect(html).not.toMatch(/<details[^>]* open[ =>]/);
  expect(html).toContain("Spoilers");
});
