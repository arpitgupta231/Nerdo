import { afterEach, it, expect, vi } from "vitest";
import { boundedCache } from "@/integrations/tmdb/cache";
import { tmdb } from "@/integrations/tmdb/catalog";
import { catalogQuery } from "./catalog-contract";
import { slidingLimit } from "./catalog-limit";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("limits query shape, page ranges and search terms", () => {
  for (const input of [
    { page: "0" },
    { page: "501" },
    { page: "1e1" },
    { section: "search" },
    { section: "search", q: " " },
    { kind: "album" },
    { other: 1 },
    { q: "movie" },
  ])
    expect(catalogQuery.safeParse(input).success).toBe(false);
  expect(catalogQuery.parse({})).toEqual({
    section: "trending",
    kind: "movie",
    page: 1,
  });
});

it("limits bursts in a rolling window", () => {
  vi.useFakeTimers();
  const admit = slidingLimit(2, 1000);
  admit();
  admit();
  vi.advanceTimersByTime(999);
  expect(admit).toThrow(expect.objectContaining({ status: 429 }));
  vi.advanceTimersByTime(1);
  expect(admit).not.toThrow();
});

it("coalesces simultaneous requests, evicts old entries and retries failed requests", async () => {
  vi.useFakeTimers();
  const cached = boundedCache<number>(1, 100);
  const load = vi.fn(async () => 12);
  await Promise.all([cached("a", load), cached("a", load)]);
  expect(load).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(100);
  await cached("a", load);
  await cached("b", load);
  await cached("a", load);
  expect(load).toHaveBeenCalledTimes(4);
  await expect(
    cached("b", async () => {
      throw Error("fail");
    }),
  ).rejects.toThrow();
  await expect(cached("b", load)).resolves.toBe(12);
});

it("maps TV premieres, aggregate directors, genres and artwork without importing provider ratings", async () => {
  vi.stubEnv("TMDB_ACCESS_TOKEN", "test");
  const show = {
    id: 19,
    name: "A series",
    poster_path: "/abc.jpg",
    first_air_date: "2030-01-01",
    vote_average: 7.8,
    genre_ids: [3],
  };
  const genre = { id: 3, name: "Drama" };
  const request = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname.includes("/genre/"))
      return Response.json({ genres: [genre] });
    if (url.pathname.endsWith("/discover/tv")) {
      expect(url.searchParams.has("first_air_date.gte")).toBe(true);
      return Response.json({
        results: [show, { ...show, id: 11, adult: true }],
        page: 1,
        total_pages: 1234,
      });
    }
    expect(url.searchParams.get("append_to_response")).toBe(
      "aggregate_credits",
    );
    return Response.json({
      ...show,
      genres: [genre],
      aggregate_credits: {
        cast: [{ name: "Actor" }],
        crew: [{ name: "Director A", id: 42, jobs: [{ job: "Director" }] }],
      },
    });
  });
  vi.stubGlobal("fetch", request);
  const query = { kind: "tv", section: "upcoming", page: 1 } as const;
  const page = await tmdb.list(query);
  expect(page.pages).toBe(500);
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({
    genres: ["Drama"],
    poster: "https://image.tmdb.org/t/p/w500/abc.jpg",
    externalId: "19",
  });
  expect(page.items[0]).not.toHaveProperty("vote_average");
  await tmdb.list(query);
  expect(request).toHaveBeenCalledTimes(2);
  expect(await tmdb.detail("tv", "19")).toMatchObject({
    directors: ["Director A"],
    directorRefs: [{ name: "Director A", id: "tmdb:person:42" }],
    genreRefs: [{ id: "tmdb:genre:3", name: "Drama" }],
    cast: ["Actor"],
  });
});

it("maps movie credits and upstream throttling", async () => {
  vi.useFakeTimers();
  vi.stubEnv("TMDB_ACCESS_TOKEN", "test");
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response("private", { status: 429 }))
    .mockResolvedValueOnce(
      Response.json({
        id: 123,
        title: "Film",
        credits: { cast: [], crew: [{ name: "Alice", job: "Director" }] },
      }),
    );
  vi.stubGlobal("fetch", request);
  await expect(tmdb.detail("movie", "123")).rejects.toMatchObject({
    status: 429,
  });
  await expect(tmdb.detail("movie", "123")).rejects.toMatchObject({
    status: 429,
    retryAfter: 1,
  });
  expect(request).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  await expect(tmdb.detail("movie", "123")).resolves.toMatchObject({
    title: "Film",
    directors: ["Alice"],
  });
});
