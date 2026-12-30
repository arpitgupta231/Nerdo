import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/(discover)/page";
import { PeopleResults, PeopleRows } from "@/components/culture/people-results";
import { useViewerScope } from "@/components/navigation";
import { catalogSearch } from "@/components/culture/catalogue";
import { destination } from "@/lib/return-route";
import { normalizePeopleQuery } from "@/modules/people-contract";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/components/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/navigation")>()),
  useViewerScope: vi.fn(() => null),
}));

const id = "10000000-0000-4000-8000-000000000002";

it("renders People as a catalogue filter without media sources or credits", async () => {
  const html = renderToStaticMarkup(
    await Page({
      searchParams: Promise.resolve({ kind: "people", q: "@LuNa" }),
    }),
  );
  expect(html).toContain('aria-label="Search people"');
  expect(html).toContain('name="kind" value="people"');
  expect(html).toContain("Loading people");
  expect(html).toContain("Communities");
  expect(html).not.toContain("Music source");
  expect(html).not.toContain(">trending<");
  expect(html).not.toContain('aria-label="Credits"');
});

it.each(["", "two words", "@", "x".repeat(25), "bad-%"])(
  "does not request the directory for blank or invalid search %s",
  async (q) => {
    const html = renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve({ kind: "people", q }) }),
    );
    expect(html).toContain("Find people by handle");
    expect(html).not.toContain("Loading people");
    expect(normalizePeopleQuery(q)).toBeUndefined();
  },
);

it("keeps mixed-case handles and the optional @ readable while normalizing the query", () => {
  expect(normalizePeopleQuery(" @LuNa_2 ")).toBe("luna_2");
  const search = catalogSearch(
    { kind: "people", section: "trending", q: "", page: 3 },
    " @LuNa_2 ",
  );
  expect(search.href).toBe("/catalog?kind=people&q=%40LuNa_2");
  expect(search.results).toMatchObject({
    kind: "people",
    page: 1,
    q: "@LuNa_2",
  });
  expect(destination(search.href)).toBe(search.href);
});

it("shows available member handles, mutual status and direct member links", () => {
  const html = renderToStaticMarkup(
    createElement(PeopleRows, {
      data: {
        participating: true,
        people: [{ id, handle: "luna", following: true, mutual: true }],
      },
      refresh: vi.fn(),
    }),
  );
  expect(html).toContain("@luna");
  expect(html).toContain("Mutual");
  expect(html).toContain('href="/feed?member=' + id + '"');
  expect(html).toContain('aria-label="Unfollow @luna"');
});

it("does not render a person's handle when the viewer has not opted in", () => {
  const html = renderToStaticMarkup(
    createElement(PeopleRows, {
      data: {
        participating: false,
        people: [
          { id, handle: "private_fixture", following: false, mutual: false },
        ],
      },
      refresh: vi.fn(),
    }),
  );
  expect(html).toContain("Go to Feed");
  expect(html).not.toContain("private_fixture");
  expect(html).not.toContain(id);
});

it("remounts private directory results when the viewer changes", () => {
  vi.mocked(useViewerScope).mockReturnValueOnce("first-viewer");
  const first = PeopleResults({ q: "luna" });
  vi.mocked(useViewerScope).mockReturnValueOnce("second-viewer");
  const second = PeopleResults({ q: "luna" });
  expect(first.key).toBe("first-viewer");
  expect(second.key).toBe("second-viewer");
});
