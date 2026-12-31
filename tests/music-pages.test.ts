import { MusicActions } from "@/components/culture/itunes-details";
import Discover from "@/app/catalog/(discover)/page";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/music/[kind]/[id]/page";
import ITunesPage from "@/app/catalog/music/itunes/[kind]/[id]/page";
import { MusicResults, MusicRows } from "@/components/culture/music-results";
import { MusicDetails } from "@/components/culture/music-details";
import type { MusicItem } from "@/modules/music-contract";
import type {
  ITunesAlbum,
  ITunesArtist,
  ITunesDetail,
  ITunesItem,
} from "@/modules/itunes-contract";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({}),
}));

const longCredit =
  "North Station Trio feat. " + "The Lantern Orchestra, ".repeat(6) + "Mira";
const artist: ITunesArtist = {
  provider: "itunes",
  id: "42",
  kind: "artist",
  name: "The Weeknd",
  genre: "R&B/Soul",
  storeUrl: "https://music.apple.com/us/artist/the-weeknd/42",
};
const album: ITunesAlbum = {
  provider: "itunes",
  id: "53",
  kind: "album",
  name: "Kiss Land",
  artistCredit: artist.name,
  artistId: artist.id,
  trackCount: 10,
  genre: artist.genre,
  releaseDate: "2013-09-10",
  advisory: "explicit",
  storeUrl: null,
};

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
    children: (
      data:
        | { items: (ITunesItem | MusicItem)[] }
        | { item: MusicItem | ITunesDetail },
    ) => ReactNode;
    path: string;
  }) => {
    if (path.startsWith("music/legacy-album?"))
      return children({ name: "Saved album", editions: ["53"] } as never);
    if (path.startsWith("library/album?"))
      return createElement("span", null, "Rating panel");
    if (path.startsWith("music/itunes?")) {
      const params = new URLSearchParams(path.split("?")[1]);
      const isArtist = params.get("kind") === "artist";
      if (!params.has("id"))
        return children({ items: [isArtist ? artist : album] });
      const empty = params.get("id") === "99";
      if (isArtist)
        return children({
          item: { ...artist, releases: empty ? [] : [album] },
        });
      return children({
        item: {
          ...album,
          songs: empty
            ? []
            : [
                {
                  id: "1",
                  name: "Intro",
                  artistCredit: "Guest",
                  disc: 1,
                  number: 1,
                  durationMs: 65000,
                },
                {
                  id: "2",
                  name: "Outro",
                  artistCredit: longCredit,
                  disc: params.get("id") === "98" ? 1 : 2,
                  number: 1,
                  durationMs: null,
                },
                {
                  id: "3",
                  name: "Bonus",
                  artistCredit: null,
                  disc: null,
                  number: null,
                  durationMs: null,
                },
              ],
        },
      });
    }
    const record: MusicItem = path.includes("kind=artist")
      ? { ...item, kind: "artist", name: "Example", type: null }
      : item;
    if (path.startsWith("music/catalog?") && path.includes("&q="))
      return children({ items: [record] });
    return children({ item: record });
  },
}));
it.each([
  ["artist", "artist"],
  ["album", "release-group"],
] as const)(
  "links Discover to the iTunes %s and keeps legacy MusicBrainz posts on UUID pages",
  async (segment, kind) => {
    const q = "a & b";
    const discover = async (source?: string) =>
      renderToStaticMarkup(
        await Discover({ searchParams: Promise.resolve({ kind, q, source }) }),
      );
    const browse = await discover();
    expect(browse).not.toContain("source=musicbrainz");
    expect(browse).not.toContain("/feed?");
    const canonical = await discover("musicbrainz");
    expect(canonical).toEqual(browse);
    const html = renderToStaticMarkup(createElement(MusicResults, { kind, q }));
    expect(html).toContain(
      "/catalog/music/itunes/" +
        segment +
        "/" +
        (segment === "artist" ? artist.id : album.id) +
        "?q=a+%26+b",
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
    expect(page).toContain("Historical catalogue reference");
    expect(page).toContain("https://musicbrainz.org/");
    expect(page).not.toContain("/api/v1/music/catalog");
  },
);
async function itunesPage(kind: string, id: string, from?: string) {
  return renderToStaticMarkup(
    await ITunesPage({
      params: Promise.resolve({ kind, id }),
      searchParams: Promise.resolve({ q: "a & b", from }),
    }),
  );
}
it("links iTunes releases and credits while retaining the original search", async () => {
  const artistPage = await itunesPage("artist", artist.id);
  expect(artistPage).not.toContain("Cover unavailable");
  expect(artistPage).not.toContain("Rating panel");
  expect(artistPage).toContain(
    'href="https://music.apple.com/us/artist/the-weeknd/42"',
  );
  expect(artistPage).toContain(
    "/catalog/music/itunes/album/53?q=a+%26+b&amp;from=artist",
  );
  const release = await itunesPage("album", album.id, "artist");
  expect(release).toContain("Cover unavailable");
  expect(release).not.toContain("coverartarchive.org");
  expect(release).toContain('href="/catalog?kind=artist&amp;q=a+%26+b"');
  expect(release).toContain("/catalog/music/itunes/artist/42?q=a+%26+b");
  expect(await itunesPage("album", album.id)).toContain(
    'href="/catalog?kind=release-group&amp;q=a+%26+b"',
  );
  for (const text of [
    "Rating panel",
    "2013-09-10",
    "Explicit",
    "Showing 3 of 10",
    "Disc 1",
    "Disc 2",
    "Disc unknown",
    "Guest",
    "1:05",
  ])
    expect(release).toContain(text);
  for (const html of [artistPage, release]) {
    expect(html).not.toMatch(
      /<img|<audio|<video|\/library|Wikidata|previewUrl/i,
    );
    expect(html).not.toMatch(
      /Read-only|Store ID|Find a MusicBrainz match|No linked post tag|iTunes \(US\)|Library saves are unavailable/,
    );
    const entry = html === artistPage ? artist : album;
    expect(html).toContain(
      "/feed?kind=itunes-" + entry.kind + "&amp;id=" + entry.id,
    );
    expect(html).not.toMatch(/tabindex="-1"/);
  }
});
it("keeps full track credits separate from titles and timings before measuring overflow", async () => {
  const html = await itunesPage("album", album.id);
  const intro = html.match(/<li\b[^>]*>[^]*?Intro[^]*?<\/li>/)?.[0];
  expect(intro?.replace(/<[^>]+>/g, "")).toContain("IntroGuest1:05");
  expect(html).toContain(">" + longCredit + "</span>");
  expect(html.match(/overflow-hidden whitespace-nowrap/g)).toHaveLength(2);
  expect(html).not.toContain("mask-image");
});

it("separates unknown tracks even when the only known disc is 1", async () => {
  const html = await itunesPage("album", "98");
  expect(html).toContain("Disc 1");
  expect(html).toContain("Disc unknown");
  expect(html).not.toContain("Disc 2");
});
it("distinguishes same-name artists and editions even when the metadata matches", () => {
  for (const item of [artist, album]) {
    const html = renderToStaticMarkup(
      createElement(MusicRows, { items: [item, { ...item, id: "98" }] }),
    );
    for (const id of [item.id, "98"]) {
      expect(html).toContain("Store ID " + id);
      expect(html).toContain("/catalog/music/itunes/" + item.kind + "/" + id);
    }
    expect(html).not.toMatch(/wikidata|previewUrl|<img/i);
  }
});
it("keeps duplicate album links distinct without store identifiers in the artist discography", () => {
  const html = renderToStaticMarkup(
    createElement(MusicRows, {
      items: [album, { ...album, id: "98" }],
      discography: true,
    }),
  );
  expect(html).not.toContain("Store ID");
  expect(html).toContain("/catalog/music/itunes/album/53");
  expect(html).toContain("/catalog/music/itunes/album/98");
  expect(html).toContain("2013-09-10");
});
it("shows empty iTunes release and track states", async () => {
  expect(await itunesPage("artist", "99")).toContain("No releases available");
  expect(await itunesPage("album", "99")).toContain("No tracklist available");
});
it("keeps numeric IDs, UUIDs and unknown kinds out of each other's routes", async () => {
  for (const [kind, key] of [
    ["artist", id],
    ["album", "01"],
    ["release-group", "42"],
    ["artist", "9007199254740992"],
  ])
    await expect(itunesPage(kind, key)).rejects.toThrow(/404/);
  await expect(
    Page({
      params: Promise.resolve({ kind: "artist", id: "42" }),
      searchParams: Promise.resolve({}),
    }),
  ).rejects.toThrow(/404/);
});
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

it("uses exact native iTunes IDs for post tags", () => {
  for (const entry of [
    { ...artist, releases: [] },
    { ...album, songs: [] },
  ]) {
    const html = renderToStaticMarkup(
      createElement(MusicActions, { item: entry }),
    );
    expect(html).toContain(
      "/feed?kind=itunes-" + entry.kind + "&amp;id=" + entry.id,
    );
    expect(html).toContain("Tag a post");
  }
});
