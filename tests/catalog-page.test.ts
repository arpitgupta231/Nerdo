import { beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/catalog/[id]/page";
import Discover from "@/app/catalog/(discover)/page";
import { Pager } from "@/components/culture/title";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const destination = vi.hoisted(() => vi.fn());
vi.mock("@/lib/database", () => ({ albumDestination: destination }));
const lookupTitle = vi.hoisted(() => vi.fn());
vi.mock("@/modules/catalog-store", () => ({ lookupTitle }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  redirect: (path: string) => {
    throw Error(path);
  },
  notFound: () => {
    throw new Error("404");
  },
}));

beforeEach(() => {
  lookupTitle.mockReset();
});

function expectCredits(html: string, count: number) {
  expect(html.match(/aria-label="Credits"/g) ?? []).toHaveLength(count);
  expect(html.match(/>Credits<\/h2>/g) ?? []).toHaveLength(count);
  expect(html.match(/src="\/tmdb\.svg"/g) ?? []).toHaveLength(count);
  expect(
    html.match(/href="https:\/\/www\.themoviedb\.org\/"/g) ?? [],
  ).toHaveLength(count);
  expect(
    html.split(
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    ),
  ).toHaveLength(count + 1);
}

it.each(["movie", "tv", "artist", "release-group", "community", "people"])(
  "scopes Discover credits to TMDB data for %s",
  async (kind) => {
    for (const q of ["", "summer"]) {
      const page = await Discover({
        searchParams: Promise.resolve({ kind, q }),
      });
      const html = renderToStaticMarkup(page);
      const music = kind === "artist" || kind === "release-group";
      expectCredits(
        html,
        music || kind === "community" || kind === "people" ? 0 : 1,
      );
      if (music) {
        expect(html).not.toContain('aria-label="Music source"');
        expect(html).not.toContain("source=musicbrainz");
        expect(html).not.toContain("These results cannot be tagged");
      }
    }
  },
);

it("credits TMDB once in the shared movie and TV detail shell", async () => {
  const id = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";
  lookupTitle.mockResolvedValueOnce({ id });
  expectCredits(
    renderToStaticMarkup(
      await Page({
        params: Promise.resolve({ id }),
        searchParams: Promise.resolve({}),
      }),
    ),
    1,
  );
});

it("returns not found before rendering malformed and unknown catalogue IDs", async () => {
  const page = (id: string) =>
    Page({
      searchParams: Promise.resolve({}),
      params: Promise.resolve({ id }),
    });
  await expect(page("bad")).rejects.toThrow("404");
  expect(lookupTitle).not.toHaveBeenCalled();
  const id = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";
  lookupTitle.mockResolvedValueOnce(null);
  await expect(page(id)).rejects.toThrow("404");
  expect(lookupTitle).toHaveBeenCalledWith(id);
});

it("offers a working return path instead of impossible page counts", () => {
  const markup = renderToStaticMarkup(
    createElement(Pager, {
      page: 2,
      pages: 1,
      href: (page) => "/catalog?q=Arrival&page=" + page,
    }),
  );
  expect(markup).not.toContain("2 of 1");
  expect(markup).toContain('href="/catalog?q=Arrival&amp;page=1"');
});

it("routes a rated album's Library UUID to its exact provider detail", async () => {
  const id = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";
  lookupTitle.mockResolvedValue(null);
  for (const [provider, key, segment] of [
    ["itunes", "1802175271", "itunes/album"],
    ["musicbrainz", id, "album"],
  ]) {
    destination.mockResolvedValueOnce({ provider, id: key });
    await expect(
      Page({
        params: Promise.resolve({ id }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("/catalog/music/" + segment + "/" + key);
  }
});
