import { afterEach, expect, it, vi } from "vitest";
import { createLastfmCharts, lastfmChartsURL } from "@/providers/lastfm-charts";
import { createLastfmChartReader } from "@/modules/lastfm-charts";
import {
  lastfmChart,
  type AvailableLastfmChart,
  type LastfmChartKind,
} from "@/modules/lastfm-charts-contract";
import type { MusicStore } from "@/integrations/music/upstash";
import { GET as artistsGET } from "@/app/api/v1/discover/charts/artists/route";
import { GET as tracksGET } from "@/app/api/v1/discover/charts/tracks/route";

const key = "1234567890abcdef1234567890abcdef";
const settings = {
  LASTFM_API_KEY: key,
  NERDO_LASTFM_CHARTS_ENABLED: "true",
  NERDO_LASTFM_CHARTS_USAGE_REVIEWED: "true",
};
const artist = {
  name: "Example musician",
  url: "http://www.last.fm/music/Example+musician",
  image: [{ "#text": "https://example.invalid/art" }],
  mbid: "ignored",
  playcount: "1000",
};
const track = {
  name: "Example track",
  artist: { name: artist.name, url: artist.url },
  url: artist.url + "/_/Example+track",
  streamable: "1",
  image: [{ "#text": "https://example.invalid/art" }],
};
const artists = (...rows: unknown[]) =>
  Response.json({ artists: { artist: rows } });
const tracks = (...rows: unknown[]) =>
  Response.json({ tracks: { track: rows } });
const chart = (kind: LastfmChartKind): AvailableLastfmChart =>
  kind === "artists"
    ? {
        available: true,
        kind,
        items: [
          {
            rank: 1,
            name: artist.name,
            url: artist.url.replace("http:", "https:"),
          },
        ],
      }
    : {
        available: true,
        kind,
        items: [
          {
            rank: 1,
            name: track.name,
            artist: artist.name,
            url: track.url.replace("http:", "https:"),
          },
        ],
      };
const query = new URLSearchParams();

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses only official chart methods with a server key and retains provider order", async () => {
  const second = {
    ...artist,
    name: "Other musician",
    url: "https://www.last.fm/music/Other+musician",
  };
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(artists(artist, second))
    .mockResolvedValueOnce(tracks(track));
  const load = createLastfmCharts(fetch);
  const result = await load("artists", key);
  expect(result).toEqual({
    ...chart("artists"),
    items: [
      chart("artists").items[0],
      { rank: 2, name: second.name, url: second.url },
    ],
  });
  expect(await load("tracks", key)).toEqual(chart("tracks"));
  for (const [index, method] of [
    "chart.gettopartists",
    "chart.gettoptracks",
  ].entries()) {
    const [input, options] = fetch.mock.calls[index];
    const url = new URL(String(input));
    expect(url.origin + url.pathname).toBe(lastfmChartsURL);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      method,
      api_key: key,
      format: "json",
      limit: "10",
      page: "1",
    });
    expect(options).toMatchObject({
      cache: "no-store",
      redirect: "error",
      headers: {
        Accept: "application/json",
        "User-Agent": expect.stringContaining("Nerdo"),
      },
      signal: expect.any(AbortSignal),
    });
  }
  expect(JSON.stringify(result)).not.toMatch(
    /image|example\.invalid|mbid|playcount/,
  );
});

it.each([
  "https://evil.invalid/music/Example",
  "https://www.last.fm.evil.invalid/music/Example",
  "https://user@www.last.fm/music/Example",
  "https://www.last.fm/music/Example?key=private",
  "https://www.last.fm/music/Example/_/Track",
])("fails closed for unsafe artist links: %s", async (url) => {
  const fetch = vi.fn(async () => artists({ ...artist, url }));
  const load = createLastfmCharts(fetch);
  await expect(load("artists", key)).rejects.toMatchObject({ status: 503 });
  await expect(load("artists", key)).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("rejects duplicate links, malformed rows, and false rank claims", async () => {
  const load = createLastfmCharts(vi.fn(async () => artists(artist, artist)));
  await expect(load("artists", key)).rejects.toMatchObject({ status: 503 });
  const expected = chart("tracks");
  expect(
    lastfmChart.safeParse({
      ...expected,
      items: [{ ...expected.items[0], rank: 2 }],
    }).success,
  ).toBe(false);
  expect(
    lastfmChart.safeParse({
      ...expected,
      items: [{ ...expected.items[0], audio: "https://invalid.test" }],
    }).success,
  ).toBe(false);
});

it("handles provider rate-limit JSON and HTTP Retry-After without retrying", async () => {
  const fetch = vi.fn(async () => Response.json({ error: 29, message: key }));
  const load = createLastfmCharts(fetch);
  await expect(load("tracks", key)).rejects.toMatchObject({
    status: 503,
    retryAfter: 300,
    message: "Last.fm chart temporarily unavailable.",
  });
  await expect(load("artists", key)).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(1);

  const throttled = createLastfmCharts(
    vi.fn(
      async () =>
        new Response(null, { status: 429, headers: { "Retry-After": "900" } }),
    ),
  );
  await expect(throttled("artists", key)).rejects.toMatchObject({
    status: 503,
    retryAfter: 900,
  });
});

it("does not call provider or cache without both reviewed flags and a valid key", async () => {
  const load = vi.fn(async (kind: LastfmChartKind) => chart(kind));
  const connect = vi.fn(() => undefined);
  const read = createLastfmChartReader(load, connect);
  for (const config of [
    {},
    { ...settings, NERDO_LASTFM_CHARTS_ENABLED: "false" },
    { ...settings, NERDO_LASTFM_CHARTS_USAGE_REVIEWED: "false" },
    { ...settings, LASTFM_API_KEY: " " },
  ]) {
    expect(await read("artists", query, config)).toEqual({
      available: false,
      kind: "artists",
    });
  }
  expect(load).not.toHaveBeenCalled();
  expect(connect).not.toHaveBeenCalled();
});

it("coalesces fixed local chart requests and never uses a global cache key from the caller", async () => {
  const load = vi.fn(async (kind: LastfmChartKind) => chart(kind));
  const read = createLastfmChartReader(load, () => undefined);
  const env = { ...settings, VERCEL_ENV: "preview" };
  const responses = await Promise.all([
    read("artists", query, env),
    read("artists", query, env),
    read("tracks", query, env),
  ]);
  expect(responses).toEqual([
    chart("artists"),
    chart("artists"),
    chart("tracks"),
  ]);
  expect(await read("artists", query, env)).toEqual(chart("artists"));
  expect(load).toHaveBeenCalledTimes(2);
  await expect(
    read("artists", new URLSearchParams("limit=50"), env),
  ).rejects.toMatchObject({ status: 400 });
});

function mockStore() {
  const cache = new Map<string, string>();
  const locks = new Map<string, string>();
  const store = {
    read: vi.fn(async (name: string) => cache.get(name) ?? null),
    acquire: vi.fn(async (name: string, owner: string) => {
      if (locks.has(name)) return false;
      locks.set(name, owner);
      return true;
    }),
    finish: vi.fn(
      async (name: string, owner: string, value: string, seconds: number) => {
        if (locks.get(name) !== owner) return false;
        locks.delete(name);
        if (value && seconds > 0) cache.set(name, value);
        return !!value;
      },
    ),
  } satisfies MusicStore;
  return { store, cache };
}

it("shares one bounded, validated chart cache and owner-fenced lease across workers", async () => {
  const load = vi.fn(async (kind: LastfmChartKind) => chart(kind));
  const { store } = mockStore();
  const first = createLastfmChartReader(load, () => store);
  const second = createLastfmChartReader(load, () => store);
  const env = { ...settings, VERCEL_ENV: "production" };
  expect(await first("artists", query, env)).toEqual(chart("artists"));
  expect(await second("artists", query, env)).toEqual(chart("artists"));
  expect(load).toHaveBeenCalledTimes(1);
  expect(store.acquire).toHaveBeenCalledWith(
    "nerdo:lastfm:charts:v1:{production:artists}",
    expect.any(String),
    20,
  );
  expect(store.finish).toHaveBeenCalledWith(
    "nerdo:lastfm:charts:v1:{production:artists}",
    expect.any(String),
    JSON.stringify(chart("artists")),
    900,
  );
  expect(await second("tracks", query, env)).toEqual(chart("tracks"));
  expect(load).toHaveBeenCalledTimes(2);
});

it("fails closed if shared coordination is missing, busy, or unavailable", async () => {
  const load = vi.fn(async (kind: LastfmChartKind) => chart(kind));
  const absent = createLastfmChartReader(load, () => undefined);
  await expect(
    absent("artists", query, { ...settings, VERCEL_ENV: "production" }),
  ).rejects.toMatchObject({ status: 503 });
  await expect(
    absent("artists", query, { ...settings, KV_REST_API_URL: "invalid" }),
  ).rejects.toMatchObject({ status: 503 });
  const { store } = mockStore();
  store.read.mockRejectedValueOnce(new Error("Redis offline"));
  const broken = createLastfmChartReader(load, () => store);
  await expect(broken("artists", query, settings)).rejects.toMatchObject({
    status: 503,
  });
  store.acquire.mockResolvedValueOnce(false);
  await expect(broken("artists", query, settings)).rejects.toMatchObject({
    status: 503,
    retryAfter: 5,
  });
  expect(load).not.toHaveBeenCalled();
});

it("keeps an outage sentinel in shared cache, without leaking the provider response", async () => {
  const { store, cache } = mockStore();
  const load = vi.fn(async () => {
    throw new Error("private " + key);
  });
  const first = createLastfmChartReader(load, () => store);
  const second = createLastfmChartReader(load, () => store);
  await expect(first("artists", query, settings)).rejects.toMatchObject({
    status: 503,
  });
  await expect(second("artists", query, settings)).rejects.toMatchObject({
    status: 503,
  });
  expect(load).toHaveBeenCalledTimes(1);
  const raw = cache.get("nerdo:lastfm:charts:v1:{local:artists}") ?? "";
  expect(raw).toContain("unavailableUntil");
  expect(raw).not.toContain(key);
});

it("exercises both HTTP routes in disabled mode and rejects caller-selected inputs", async () => {
  vi.stubEnv("NERDO_LASTFM_CHARTS_ENABLED", "false");
  vi.stubEnv("LASTFM_API_KEY", key);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const [kind, handler] of [
    ["artists", artistsGET],
    ["tracks", tracksGET],
  ] as const) {
    const path = "http://localhost/api/v1/discover/charts/" + kind;
    const response = await handler(new Request(path));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { available: false, kind } });
    expect((await handler(new Request(path + "?limit=500"))).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("exercises the enabled HTTP track route against an injected provider response", async () => {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("NERDO_REQUIRE_SHARED_PROVIDER_LIMITS", undefined);
  for (const name of [
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "KV_REST_API_URL",
    "KV_REST_API_TOKEN",
    "KV_REST_API_READ_ONLY_TOKEN",
  ])
    vi.stubEnv(name, undefined);
  const fetch = vi.fn(async () => tracks(track));
  vi.stubGlobal("fetch", fetch);
  const response = await tracksGET(
    new Request("http://localhost/api/v1/discover/charts/tracks"),
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ data: chart("tracks") });
  expect(fetch).toHaveBeenCalledTimes(1);
});
