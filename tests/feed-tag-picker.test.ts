import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import {
  FeedTagPicker,
  tagFor,
  tagSearchPath,
} from "@/components/feed-tag-picker";
import { command, feedQuery } from "@/modules/feed-contract";
import type { MusicItem } from "@/modules/music-contract";
import type { Title } from "@/modules/culture-types";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
const id = "10000000-0000-4000-8000-000000000008";
const film: Title = {
  id,
  kind: "movie",
  title: "Summer Light",
  date: "2025-10-05",
  overview: "",
  average: null,
  ratingCount: 0,
  backdrop: null,
  poster: null,
  genres: [],
  directors: [],
  cast: [],
};
const music: MusicItem = {
  id,
  kind: "release-group",
  name: "Nightfall",
  artistCredit: "Shoreline",
  firstReleaseDate: "2024",
  disambiguation: null,
  country: null,
  type: "Album",
  provider: "musicbrainz",
};

it.each([
  [film, "title", "/catalog/" + id, "Summer Light"],
  [{ ...film, kind: "tv" as const }, "title", "/catalog/" + id, "TV show"],
  [music, "album", "/catalog/music/album/" + id, "Shoreline"],
  [
    { ...music, kind: "artist" as const, artistCredit: null },
    "artist",
    "/catalog/music/artist/" + id,
    "Nightfall",
  ],
] as const)(
  "attaches $kind results with the existing feed contract and detail route",
  (item, kind, href, label) => {
    const selected = tagFor(item, item.kind);
    expect(selected?.attachment).toEqual({ kind, id });
    expect(
      command.safeParse({
        action: "post",
        body: "A note",
        audience: "private",
        attachment: selected?.attachment,
      }).success,
    ).toBe(true);
    const html = renderToStaticMarkup(
      createElement(FeedTagPicker, {
        selected,
        change: vi.fn(),
        disabled: false,
      }),
    );
    expect(html).toContain('href="' + href + '"');
    expect(html).toContain(label);
    expect(html).toContain('aria-label="Remove tag"');
  },
);

it("excludes invalid identities and mismatched media types", () => {
  expect(tagFor({ ...film, id: "42" }, "movie")).toBeUndefined();
  expect(tagFor(film, "tv")).toBeUndefined();
  expect(tagFor(music, "artist")).toBeUndefined();
});

it("uses the Discover endpoints and bounds for each kind", () => {
  for (const kind of ["movie", "tv"] as const) {
    expect(tagSearchPath(kind, "  A & B  ")).toBe(
      "catalog?kind=" + kind + "&section=search&q=A+%26+B&page=1",
    );
    expect(tagSearchPath(kind, "   ")).toBeUndefined();
    expect(tagSearchPath(kind, "x".repeat(121))).toBeUndefined();
  }
  for (const kind of ["artist", "release-group"] as const) {
    expect(tagSearchPath(kind, "  A & B  ")).toBe(
      "music/itunes?kind=" +
        (kind === "release-group" ? "album" : kind) +
        "&q=A+%26+B",
    );
    expect(tagSearchPath(kind, " x ")).toBeUndefined();
    expect(tagSearchPath(kind, "x".repeat(101))).toBeUndefined();
  }
});

it("retains attachments from Discover without a search result", () => {
  const html = renderToStaticMarkup(
    createElement(FeedTagPicker, {
      selected: { attachment: { kind: "album", id } },
      change: vi.fn(),
      disabled: false,
    }),
  );
  expect(html).toContain("/catalog/music/album/" + id);
  expect(html).toContain("Remove tag");
});

it("keeps media filters on cursor pages and separates community timelines", () => {
  for (const media of ["movie", "tv", "artist", "album"]) {
    const q = {
      media,
      following: "yes",
      last: id,
      before: "2026-12-01T00:00:00Z",
    };
    expect(feedQuery.parse(q)).toEqual(q);
    expect(feedQuery.safeParse({ media, community: media }).success).toBe(
      false,
    );
  }
  expect(feedQuery.safeParse({ media: "other" }).success).toBe(false);
});
it("shows inline media filters and a collapsed search combobox", () => {
  const html = renderToStaticMarkup(
    createElement(FeedTagPicker, { disabled: false, change: vi.fn() }),
  );
  expect(html).toContain('role="combobox"');
  for (const label of ["Movies", "TV shows", "Albums", "Artists"])
    expect(html).toContain(label);
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain('type="search"');
  expect(html).not.toContain('role="listbox"');
});

it("uses exact native iTunes identity and links without MusicBrainz mapping", () => {
  const artist = {
    provider: "itunes",
    kind: "artist",
    id: "42",
    name: "Artist",
    genre: null,
    storeUrl: null,
  } as const;
  const album = {
    provider: "itunes",
    kind: "album",
    id: "53",
    name: "Album",
    artistCredit: "Artist",
    artistId: "42",
    genre: null,
    trackCount: 10,
    releaseDate: null,
    advisory: null,
    storeUrl: null,
  } as const;
  for (const [item, filter] of [
    [artist, "artist"],
    [album, "release-group"],
  ] as const) {
    const selected = tagFor(item, filter);
    expect(selected?.attachment).toEqual({
      kind: "itunes-" + item.kind,
      id: item.id,
    });
    const html = renderToStaticMarkup(
      createElement(FeedTagPicker, {
        selected,
        change: vi.fn(),
        disabled: false,
      }),
    );
    expect(html).toContain(
      "/catalog/music/itunes/" + item.kind + "/" + item.id,
    );
  }
  expect(tagFor(artist, "release-group")).toBeUndefined();
  expect(tagFor({ ...artist, id: "01" }, "artist")).toBeUndefined();
});
