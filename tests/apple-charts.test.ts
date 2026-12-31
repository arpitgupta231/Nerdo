import { afterEach, expect, it, vi } from "vitest";
import {
  createAppleCharts,
  albumChartURL,
  createAppleTrackCharts,
  trackChartURL,
} from "@/providers/apple-charts";
import { appleChart, appleTrackChart } from "@/modules/apple-charts-contract";
import { GET } from "@/app/api/v1/discover/charts/albums/route";
import { GET as tracksGET } from "@/app/api/v1/discover/charts/tracks/route";
afterEach(() => vi.unstubAllGlobals());
const row = {
  kind: "albums",
  id: "53",
  name: "Example album",
  artistName: "Example artist",
  url: "https://music.apple.com/in/album/example/53",
  artworkUrl100: "https://example.invalid/art",
};
const feed = (...results: unknown[]) =>
  Response.json({ feed: { country: "in", results } });
it("preserves provider order and rejects artwork and arbitrary links", async () => {
  const fetch = vi.fn(async () =>
    feed(row, {
      ...row,
      id: "42",
      url: "https://music.apple.com/in/album/example/42",
    }),
  );
  const charts = createAppleCharts(fetch);
  const result = await charts();
  expect(fetch).toHaveBeenCalledWith(
    albumChartURL,
    expect.objectContaining({ redirect: "error", cache: "no-store" }),
  );
  expect(result).toEqual({
    storefront: "IN",
    albums: [
      {
        rank: 1,
        id: "53",
        name: row.name,
        artist: row.artistName,
        url: row.url,
      },
      {
        rank: 2,
        id: "42",
        name: row.name,
        artist: row.artistName,
        url: "https://music.apple.com/in/album/example/42",
      },
    ],
  });
  expect(JSON.stringify(result)).not.toContain("artwork");
  expect(
    appleChart.safeParse({
      ...result,
      albums: [{ ...result.albums[0], rank: 2 }],
    }).success,
  ).toBe(false);
});
it.each([
  "https://evil.invalid/in/album/example/53",
  "https://music.apple.com/in/album/example/54",
  "https://music.apple.com/us/album/example/53",
  "https://music.apple.com/in/album/example/53?source=unexpected",
])("fails closed for invalid chart links", async (url) => {
  const fetch = vi.fn(async () => feed({ ...row, url }));
  const charts = createAppleCharts(fetch);
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("checks the fixed query before calling any chart provider", async () => {
  expect(
    (
      await GET(
        new Request(
          "http://localhost/api/v1/discover/charts/albums?country=GB",
        ),
      )
    ).status,
  ).toBe(400);
});

const song = {
  kind: "songs",
  id: "61",
  name: "Example song",
  artistName: "Example musician",
  url: "https://music.apple.com/in/album/example/53?i=61",
  artworkUrl100: "https://example.invalid/art",
  previewUrl: "https://example.invalid/audio",
};
const normalizedSong = {
  rank: 1,
  id: song.id,
  name: song.name,
  artist: song.artistName,
  url: song.url,
};

it("preserves official Apple song chart order and exact track links", async () => {
  const load = vi.fn(async () =>
    feed(song, {
      ...song,
      id: "62",
      url: "https://music.apple.com/in/album/example/53?i=62",
    }),
  );
  const charts = createAppleTrackCharts(load);
  const result = await charts();
  expect(result).toEqual({
    storefront: "IN",
    tracks: [
      normalizedSong,
      {
        ...normalizedSong,
        rank: 2,
        id: "62",
        url: "https://music.apple.com/in/album/example/53?i=62",
      },
    ],
  });
  expect(load).toHaveBeenCalledWith(
    trackChartURL,
    expect.objectContaining({
      cache: "no-store",
      redirect: "error",
      signal: expect.any(AbortSignal),
    }),
  );
  expect(JSON.stringify(result)).not.toMatch(
    /artwork|preview|example\.invalid/,
  );
  expect(
    appleTrackChart.safeParse({
      ...result,
      tracks: [{ ...normalizedSong, rank: 2 }],
    }).success,
  ).toBe(false);
});

it.each([
  "not a link",
  "https://evil.invalid/in/album/example/53?i=61",
  "https://music.apple.com/in/album/example/53",
  "https://music.apple.com/in/album/example/53?i=62",
  "https://music.apple.com/in/album/example/53?i=61&extra=1",
  "https://music.apple.com/gb/album/example/53?i=61",
  "https://music.apple.com/us/album/example/53?i=61",
  "https://music.apple.com/in/album/example/9007199254740992?i=61",
])("rejects unsafe or mismatched song links: %s", async (url) => {
  const fetcher = vi.fn(async () => feed({ ...song, url }));
  const charts = createAppleTrackCharts(fetcher);
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(
    appleTrackChart.safeParse({
      storefront: "IN",
      tracks: [{ ...normalizedSong, url }],
    }).success,
  ).toBe(false);
});

it("keeps failures and cooldowns independent of the album shelf", async () => {
  const albums = createAppleCharts(vi.fn(async () => feed(row)));
  const fetcher = vi.fn(
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "300" } }),
  );
  const tracks = createAppleTrackCharts(fetcher);
  await expect(tracks()).rejects.toMatchObject({
    status: 503,
    retryAfter: 300,
  });
  await expect(tracks()).rejects.toMatchObject({ status: 503 });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((await albums()).albums).toHaveLength(1);
});

it("exercises the fixed track HTTP route and reuses its bounded local cache", async () => {
  const fetcher = vi.fn(async () => feed(song));
  vi.stubGlobal("fetch", fetcher);
  const path = "http://localhost/api/v1/discover/charts/tracks";
  expect((await tracksGET(new Request(path + "?country=GB"))).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
  for (let count = 0; count < 2; count++) {
    const result = await tracksGET(new Request(path));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({
      data: { storefront: "IN", tracks: [normalizedSong] },
    });
    expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  }
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("uses India feed endpoints and rejects chart data for another territory", async () => {
  expect(albumChartURL).toBe(
    "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/10/albums.json",
  );
  expect(trackChartURL).toBe(
    "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/10/songs.json",
  );
  const albums = createAppleCharts(
    vi.fn(async () =>
      Response.json({ feed: { country: "us", results: [row] } }),
    ),
  );
  const tracks = createAppleTrackCharts(
    vi.fn(async () =>
      Response.json({ feed: { country: "us", results: [song] } }),
    ),
  );
  await expect(albums()).rejects.toMatchObject({ status: 503 });
  await expect(tracks()).rejects.toMatchObject({ status: 503 });
  expect(
    appleTrackChart.safeParse({ storefront: "US", tracks: [normalizedSong] })
      .success,
  ).toBe(false);
});
