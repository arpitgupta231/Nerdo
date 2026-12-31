import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import {
  FavouriteShelves,
  ProfileFavourites,
} from "@/components/profile-favourites";
import { profileFavouritesFor } from "@/modules/profile-favourites";

const mocks = vi.hoisted(() => ({
  asViewer: vi.fn(),
  albumDestination: vi.fn(),
}));
vi.mock("@/lib/database", () => mocks);

const a = "10000000-0000-4000-8000-000000000001";
const b = "10000000-0000-4000-8000-000000000002";
const film = "10000000-0000-4000-8000-000000000003";
const album = "10000000-0000-4000-8000-000000000004";
const edition = "10000000-0000-4000-8000-000000000005";
const mb = "db94bd3e-0198-4d07-a606-7b618610d4a8";

beforeEach(() => {
  vi.resetAllMocks();
});

it("uses the owner's scope and returns exact film and album identities with safe covers", async () => {
  const query = vi.fn((parts: TemplateStringsArray) => {
    expect(parts.join(" ")).toContain("e.user_id=auth.uid()");
    expect(parts.join(" ")).toContain("e.favourite");
    expect(parts.join(" ")).toContain("t.kind='movie'");
    expect(parts.join(" ")).toContain("t.kind='album'");
    expect(parts.join(" ")).toContain("t.kind='tv'");
    expect(parts.join(" ").match(/limit 3/g)).toHaveLength(3);
    return [
      {
        id: film,
        kind: "movie",
        title: "Film",
        poster: "https://image.tmdb.org/t/p/w342/fixture.jpg",
      },
      { id: "tv", kind: "tv", title: "Television", poster: null },
      { id: album, kind: "album", title: "Album", poster: null },
      {
        id: edition,
        kind: "album",
        title: "Exact edition",
        poster: "https://is1-ssl.mzstatic.com/unapproved.jpg",
      },
    ];
  });
  mocks.asViewer.mockImplementation(async (owner, fn) =>
    fn({ $queryRaw: owner === a ? query : vi.fn().mockResolvedValue([]) }),
  );
  mocks.albumDestination.mockImplementation(async (key) =>
    key === album
      ? { provider: "musicbrainz", id: mb }
      : { provider: "itunes", id: "1802175271" },
  );
  expect(await profileFavouritesFor(a)).toEqual({
    shows: [{ id: "tv", title: "Television", cover: null }],
    films: [
      {
        id: film,
        title: "Film",
        cover: "https://image.tmdb.org/t/p/w342/fixture.jpg",
      },
    ],
    albums: [
      {
        id: album,
        title: "Album",
        cover: null,
      },
      { id: edition, title: "Exact edition", cover: null },
    ],
  });
  expect(await profileFavouritesFor(b)).toEqual({
    films: [],
    shows: [],
    albums: [],
  });
  expect(mocks.asViewer).toHaveBeenNthCalledWith(1, a, expect.any(Function));
  expect(mocks.asViewer).toHaveBeenNthCalledWith(2, b, expect.any(Function));
  expect(mocks.albumDestination.mock.calls).toEqual([[album], [edition]]);
});

it("renders separate unranked three-column poster and album rows with useful vacant slots", () => {
  const items = Array.from({ length: 4 }, (_, i) => ({
    id: i === 0 ? film : String(i),
    title: "Film " + i,
    cover: null,
  }));
  const html = renderToStaticMarkup(
    createElement(FavouriteShelves, {
      films: items,
      albums: [{ id: album, title: "Album", cover: null }],
    }),
  );
  expect(html).toContain("Favourite Films");
  expect(html).toContain("Favourite Albums");
  expect(html.match(/grid-cols-3/g)).toHaveLength(2);
  expect(html.match(/aspect-\[2\/3\]/g)).toHaveLength(3);
  expect(html.match(/aspect-square/g)).toHaveLength(3);
  expect(html.match(/<li /g)).toHaveLength(6);
  expect(html).not.toContain("Film 3");
  expect(html).toContain('href="/catalog/' + film + '"');
  expect(html).toContain('href="/catalog/' + album + '"');
  expect(html).toContain('href="/library?view=favourites"');
  expect(html).toContain('aria-label="Find a favourite album"');
  expect(html).toContain("Cover unavailable");
});

it("offers one discovery link per empty shelf only to its owner", () => {
  for (const readOnly of [true, false]) {
    const html = renderToStaticMarkup(
      createElement(FavouriteShelves, { films: [], albums: [], readOnly }),
    );
    expect(html.match(/Find a favourite/g) ?? []).toHaveLength(
      readOnly ? 0 : 2,
    );
    expect(html.includes("Manage in Library")).toBe(!readOnly);
  }
});

it("keeps account rendering available when the optional shelves fail", async () => {
  mocks.asViewer.mockRejectedValueOnce(new Error("Unavailable"));
  const html = renderToStaticMarkup(await ProfileFavourites({ viewerId: a }));
  expect(html).toContain("Your favourites couldn’t load");
  expect(html).toContain('href="/library?view=favourites"');
});
