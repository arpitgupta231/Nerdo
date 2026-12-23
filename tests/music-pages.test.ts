import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/music/[kind]/[id]/page";
import { MusicResults } from "@/components/culture/music-results";
import { MusicDetails } from "@/components/culture/music-details";
import type { MusicItem } from "@/modules/music-contract";

const id = "de9470f4-f4a3-4ddf-967b-ac77c886ad49";
const item: MusicItem = {
  id,
  kind: "release-group",
  name: "Kiss Land",
  artistCredit: "The Weeknd",
  firstReleaseDate: "2013",
  type: "Album",
  country: null,
  disambiguation: null,
  provider: "musicbrainz",
};
vi.mock("@/components/culture/remote", () => ({
  Remote: ({
    children,
    path,
  }: {
    children: (data: { items: MusicItem[]; item: MusicItem }) => ReactNode;
    path: string;
  }) => {
    const record: MusicItem = path.includes("kind=artist")
      ? { ...item, kind: "artist", name: "Example", type: null }
      : item;
    return children({ items: [record], item: record });
  },
}));
it.each([
  ["artist", "artist"],
  ["album", "release-group"],
] as const)(
  "links to %s without rendering details inline",
  async (segment, kind) => {
    const q = "a & b";
    const html = renderToStaticMarkup(createElement(MusicResults, { kind, q }));
    expect(html).toContain(
      "/catalog/music/" + segment + "/" + id + "?q=a+%26+b",
    );
    expect(html).not.toMatch(/aria-expanded|<h1|<figure/);
    const page = renderToStaticMarkup(
      await Page({
        params: Promise.resolve({ kind: segment, id }),
        searchParams: Promise.resolve({ q }),
      }),
    );
    expect(page).toContain('href="/catalog?kind=' + kind + '&amp;q=a+%26+b"');
    expect(page).toContain("<h1");
    expect(page).toContain("/feed?kind=" + segment + "&amp;id=" + id);
    expect(page).toContain(
      segment === "album"
        ? "Representative edition"
        : "No additional artist information",
    );
  },
);
it("rejects invalid music detail routes", async () => {
  for (const [kind, key] of [
    ["album", "bad"],
    ["other", id],
  ])
    await expect(
      Page({
        params: Promise.resolve({ kind, id: key }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow(/404/);
});
it("shows available artist fields without an external CTA", () => {
  const html = renderToStaticMarkup(
    createElement(MusicDetails, {
      item: {
        ...item,
        name: "Example",
        kind: "artist",
        type: "Person",
        country: "CA",
        beginArea: "Toronto",
        disambiguation: "Canadian singer",
      },
      retry: () => {},
    }),
  );
  for (const value of ["Canadian singer", "Canada", "Toronto", "Person"])
    expect(html).toContain(value);
  expect(html).not.toContain("href=");
});
