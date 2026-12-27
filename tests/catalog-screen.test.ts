import { afterEach, expect, it, vi } from "vitest";
import { GET as browse } from "@/app/api/v1/catalog/route";
import { GET as detail } from "@/app/api/v1/catalog/[id]/route";
import { catalogRows } from "@/lib/database";
import { catalogDetail, listCatalog } from "@/modules/catalog";
import { storeTitles } from "@/modules/catalog-store";
import type { Title } from "@/modules/culture-types";
import { tmdb } from "@/integrations/tmdb/catalog";

vi.mock("@/lib/database", () => ({ catalogRows: vi.fn() }));
vi.mock("@/lib/env", () => ({ getTmdbToken: () => "fixture" }));

const title: Title = {
  id: "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6",
  title: "A show",
  kind: "tv",
  genres: ["Animation"],
  overview: "",
  backdrop: null,
  poster: null,
  date: null,
  cast: [],
  directors: [],
  average: 4.5,
  ratingCount: 12,
};
const row = { title, externalId: "19" };
const movie: Title = {
  ...title,
  kind: "movie",
  id: "792c5951-d007-45a4-87b5-4ec542982a13",
};
const url = "http://127.0.0.1/api/v1/catalog";
const genre = { id: 16, name: "Animation" };
const storage = vi.mocked(catalogRows);
afterEach(() => {
  storage.mockReset();
  vi.unstubAllGlobals();
});

it("classifies existing TMDB movies without changing their IDs, ratings or genres", async () => {
  const film = {
    id: 19,
    title: movie.title,
    genre_ids: [16],
    original_language: "ja",
  };
  const fetcher = vi.fn(async (input: RequestInfo | URL) =>
    new URL(String(input)).pathname.includes("/genre/")
      ? Response.json({ genres: [genre] })
      : Response.json({ results: [film, film], page: 1, total_pages: 1 }),
  );
  vi.stubGlobal("fetch", fetcher);
  storage.mockResolvedValueOnce([{ title: movie, externalId: "19" }]);
  const response = await browse(
    new Request(url + "?kind=movie&section=popular"),
  );
  expect(await response.json()).toEqual({
    data: { items: [{ ...movie, classification: "anime" }], page: 1, pages: 1 },
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(storage).toHaveBeenCalledOnce();
  const batch = storage.mock.calls[0][1];
  expect(batch).toMatchObject([
    {
      kind: "movie",
      externalId: "19",
      genres: ["Animation"],
      genreRefs: [{ id: "tmdb:genre:16", name: "Animation" }],
    },
  ]);
  expect(batch[0]).not.toHaveProperty("classification");
  expect(batch[0]).not.toHaveProperty("descriptionSource");
});

it("only uses the mapped TV ID for a missing synopsis, after a verified refresh", async () => {
  storage
    .mockResolvedValueOnce([{ ...row, title: { ...title, overview: "Stale" } }])
    .mockResolvedValueOnce([row]);
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      id: 19,
      name: title.title,
      original_language: "ja",
      origin_country: ["JP", "FR"],
      genres: [genre],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const response = await detail(
    new Request(url + "/" + title.id + "?id=123&kind=movie"),
    {
      params: Promise.resolve({ id: title.id }),
    },
  );
  expect(await response.json()).toEqual({
    data: {
      ...title,
      classification: "anime",
      descriptionSource: { provider: "tmdb", kind: "tv", id: "19" },
    },
  });
  expect(storage).toHaveBeenNthCalledWith(1, "tmdb", title.id);
  expect(fetcher).toHaveBeenCalledOnce();
  expect(String(fetcher.mock.calls[0][0])).toContain("/3/tv/19?");
});

it("requires animation and Japanese language and respects contrary origin evidence", async () => {
  const base = { name: "Anime", original_language: "ja", genre_ids: [16] };
  const results = [
    { ...base, id: 1, genre_ids: [18] },
    { ...base, id: 2, original_language: "en", origin_country: ["JP"] },
    { ...base, id: 3, original_language: null },
    { ...base, id: 4, origin_country: ["US"] },
    { ...base, id: 6, origin_country: ["US", null] },
    { ...base, id: 5, origin_country: ["JP"] },
  ];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) =>
    new URL(String(input)).pathname.includes("/genre/")
      ? Response.json({ genres: [genre] })
      : Response.json({ results, page: 1, total_pages: 1 }),
  );
  const { items } = await tmdb.list({
    kind: "tv",
    section: "trending",
    page: 1,
  });
  expect(items.map((item) => item.classification)).toEqual([
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    "anime",
  ]);
});

it("joins labels by kind and provider ID even for reordered storage results", async () => {
  storage.mockResolvedValueOnce([{ title: movie, externalId: "19" }, row]);
  expect(
    await storeTitles([
      { ...title, externalId: "19", classification: "anime" },
      { ...movie, externalId: "19" },
    ]),
  ).toEqual([movie, { ...title, classification: "anime" }]);
});

it("omits optional lookups for supplied descriptions and unrecognized providers", async () => {
  for (const [name, overview] of [
    ["tmdb", "A synopsis."],
    ["other", ""],
  ]) {
    const current = { ...title, overview };
    storage
      .mockResolvedValueOnce([row])
      .mockResolvedValueOnce([{ ...row, title: current }]);
    const provider = {
      name,
      list: vi.fn(),
      detail: async () => ({ ...current, externalId: "19" }),
    };
    expect(await catalogDetail(title.id, provider)).toEqual(current);
  }
});

it("fails before importing mismatched provider identities or a new anime kind", async () => {
  for (const input of [
    { ...title, externalId: "20" },
    { ...movie, externalId: "19" },
  ]) {
    storage.mockResolvedValueOnce([row]);
    await expect(
      catalogDetail(title.id, {
        name: "tmdb",
        list: vi.fn(),
        detail: async () => input,
      }),
    ).rejects.toMatchObject({ status: 502 });
  }
  expect(storage.mock.calls).toEqual([
    ["tmdb", title.id],
    ["tmdb", title.id],
  ]);
  const list = vi.fn();
  await expect(
    listCatalog(new URLSearchParams("kind=anime"), {
      name: "tmdb",
      list,
      detail: vi.fn(),
    }),
  ).rejects.toMatchObject({ status: 400 });
  expect(list).not.toHaveBeenCalled();
});
