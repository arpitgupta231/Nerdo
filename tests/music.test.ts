import { it, expect, vi, afterEach } from "vitest";
import { createMusicBrainz } from "@/providers/musicbrainz";
import { endpoint } from "@/lib/api/http";
import { readMusicCatalog } from "@/modules/music-catalog";
const GET = endpoint((request) =>
  readMusicCatalog(new URL(request.url).searchParams),
);
const id = "a74b1b7f-71a5-4011-9441-d0b5e4122711";
const route = (q: string) =>
  GET(new Request("http://127.0.0.1/api/v1/music/catalog?" + q));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("rejects ambiguous or invalid requests before fetch", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  for (const q of [
    "q=a",
    "q=%20a%20",
    "q=ab%00",
    "q=ab&q=cd",
    "q=ab&limit=0",
    "q=ab&limit=01",
    "q=ab&limit=21",
    "id=no",
    "id=" + id + "&limit=1",
    "id=" + id + "&q=ab",
    "q=ab&extra=1",
  ])
    expect((await route("kind=artist&" + q)).status).toBe(400);
  expect(f).not.toHaveBeenCalled();
});
it.each([
  ["missing", 404, "not_found"],
  ["invalid", 502, "provider_error"],
  ["unavailable", 503, "provider_unavailable"],
  ["busy", 503, "provider_unavailable"],
] as const)(
  "maps MusicBrainzError %s to route HTTP %i (%s)",
  async (reason, status, code) => {
    vi.resetModules();
    const { MusicBrainzError } = await import("@/providers/musicbrainz");
    vi.doMock("@/providers/musicbrainz", () => ({
      MusicBrainzError,
      musicBrainz: {
        lookup: vi.fn().mockRejectedValueOnce(new MusicBrainzError(reason)),
        search: vi.fn(),
      },
    }));
    const { readMusicCatalog: isolated } =
      await import("@/modules/music-catalog");
    const { endpoint: isolatedEndpoint } = await import("@/lib/api/http");
    const isolatedGet = isolatedEndpoint((request) =>
      isolated(new URL(request.url).searchParams),
    );
    const res = await isolatedGet(
      new Request("http://127.0.0.1/api/v1/music/catalog?kind=artist&id=" + id),
    );
    expect(res.status).toBe(status);
    expect(await res.json()).toMatchObject({ error: { code } });
    vi.doUnmock("@/providers/musicbrainz");
    vi.resetModules();
  },
);
it("shares one budget and caches across route requests", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ artists: [{ id, name: "Radiohead" }] }),
    )
    .mockResolvedValueOnce(
      Response.json({
        id,
        title: "OK Computer",
        "artist-credit": [{ name: "Radiohead" }],
      }),
    );
  vi.stubGlobal("fetch", f);
  const q = "kind=artist&q=Radiohead",
    d = "kind=release-group&id=" + id;
  const results = await Promise.all([route(q), route(q), route(d)]);
  expect(results.map((r) => r.status)).toEqual([200, 200, 503]);
  expect(await results[0].json()).toMatchObject({
    data: { items: [{ provider: "musicbrainz", id, name: "Radiohead" }] },
  });
  expect((await route(q)).status).toBe(200);
  vi.advanceTimersByTime(1000);
  expect(await (await route(d)).json()).toMatchObject({
    data: { item: { artistCredit: "Radiohead", name: "OK Computer" } },
  });
  expect(f).toHaveBeenCalledTimes(2);
  expect(f.mock.calls[1][0].href).toBe(
    "https://musicbrainz.org/ws/2/release-group/" +
      id +
      "?fmt=json&inc=artist-credits%2Breleases%2Burl-rels",
  );
});
it("expires and evicts successful searches", async () => {
  let t = 0;
  const f = vi.fn(async () => Response.json({ "release-groups": [] }));
  const api = createMusicBrainz(f, () => t);
  for (let i = 0; i < 130; i++) {
    await api.search("release-group", "query" + (i % 129), 10);
    t += 1000;
  }
  t += 300000;
  await api.search("release-group", "query0", 10);
  expect(f).toHaveBeenCalledTimes(131);
});
it.each([
  [404, "missing"],
  [429, "unavailable"],
  [200, "invalid"],
])("sanitizes provider status %i", async (status, reason) => {
  await expect(
    createMusicBrainz(async () => new Response("private", { status })).lookup(
      "artist",
      id,
    ),
  ).rejects.toMatchObject({ reason, message: reason });
});
it("holds the aggregate slot through one gateway retry", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 504 }))
    .mockResolvedValueOnce(Response.json({ artists: [] }));
  const api = createMusicBrainz(f);
  const result = api.search("artist", "Radiohead", 10);
  await vi.advanceTimersByTimeAsync(1050);
  expect(f).toHaveBeenCalledTimes(1);
  await expect(api.lookup("artist", id)).rejects.toMatchObject({
    reason: "busy",
  });
  await vi.advanceTimersByTimeAsync(50);
  expect(await result).toEqual([]);
  expect(f).toHaveBeenCalledTimes(2);
  await expect(api.search("artist", "Another", 10)).rejects.toMatchObject({
    reason: "busy",
  });
});

const releaseId = "b1392450-e666-3926-a536-22c65f834433";
const album = {
  id,
  title: "Example",
  releases: [
    { id, title: "Unofficial", status: "Bootleg", date: "1990" },
    { id: "../invalid", title: "Bad", status: "Official", date: "1991" },
    { id, title: "Later", status: "Official", date: "2020" },
    {
      id: releaseId,
      title: "First",
      status: "Official",
      date: "1997-05-21",
      country: "GB",
    },
  ],
};
it("coalesces both album lookups, spaces starts and caches one edition", async () => {
  vi.useFakeTimers();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(album))
    .mockResolvedValueOnce(
      Response.json({
        id: releaseId,
        media: [
          {
            position: 1,
            format: "CD",
            tracks: [
              { number: "A1", title: "Song", length: 123000 },
              { number: "A2", recording: { title: "Unknown length" } },
            ],
          },
        ],
      }),
    );
  const api = createMusicBrainz(fetcher);
  const lookup = () => api.lookup("release-group", id);
  const result = Promise.all([lookup(), lookup()]);
  await vi.advanceTimersByTimeAsync(999);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  const [first, second] = await result;
  expect(first).toEqual(second);
  expect(first.edition).toMatchObject({
    id: releaseId,
    title: "First",
    tracklistUnavailable: false,
    media: [
      {
        format: "CD",
        tracks: [
          { number: "A1", title: "Song", durationMs: 123000 },
          { title: "Unknown length", durationMs: null },
        ],
      },
    ],
  });
  expect(fetcher.mock.calls[1][0].href).toBe(
    "https://musicbrainz.org/ws/2/release/" +
      releaseId +
      "?fmt=json&inc=recordings%2Bartist-credits",
  );
  expect(await lookup()).toEqual(first);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("retains group metadata on a failed edition request and allows another attempt", async () => {
  let time = 0;
  const f = vi.fn(async (url: URL | RequestInfo) => {
    time += 1100;
    return String(url).includes("/release/")
      ? new Response(null, { status: 503 })
      : Response.json(album);
  });
  const api = createMusicBrainz(f, () => time);
  expect(await api.lookup("release-group", id)).toMatchObject({
    name: "Example",
    edition: { media: [], tracklistUnavailable: true },
  });
  await expect(api.lookup("release-group", id)).rejects.toMatchObject({
    reason: "unavailable",
    retryAfter: 5,
  });
  expect(f).toHaveBeenCalledTimes(2);
  time += 5000;
  expect(await api.lookup("release-group", id)).toMatchObject({
    name: "Example",
    edition: { media: [], tracklistUnavailable: true },
  });
  expect(f).toHaveBeenCalledTimes(4);
});
it("never follows release links from search or invalid identifiers", async () => {
  let time = 0;
  const f = vi.fn(async () => {
    time += 1100;
    return Response.json({
      "release-groups": [album],
      ...album,
      releases: [{ id: "bad", title: "bad" }],
    });
  });
  const api = createMusicBrainz(f, () => time);
  expect(
    (await api.search("release-group", "Example", 10))[0].edition,
  ).toBeUndefined();
  expect((await api.lookup("release-group", id)).edition).toBeUndefined();
  expect(f).toHaveBeenCalledTimes(2);
});
it("breaks edition ties by MBID and ignores a mismatched release response", async () => {
  let time = 0;
  const releases = [releaseId, id].map((key) => ({
    id: key,
    title: "Same date",
    status: "Official",
    date: "1997",
  }));
  const f = vi.fn(async (url: URL | RequestInfo) => {
    time += 1100;
    return String(url).includes("/release/")
      ? Response.json({ id: releaseId, media: [] })
      : Response.json({ ...album, releases });
  });
  const item = await createMusicBrainz(f, () => time).lookup(
    "release-group",
    id,
  );
  expect(item.edition).toMatchObject({
    id,
    media: [],
    tracklistUnavailable: true,
  });
});
it.each(["kissland", "Kiss Land"])(
  "ranks normalized album matches before other release groups for %s",
  async (q) => {
    const row = (
      n: number,
      title: string,
      artist: string,
      type: string,
      count: number,
      date: string,
    ) => ({
      id: "a74b1b7f-71a5-4011-9441-d0b5e412271" + n,
      title,
      "artist-credit": [{ name: artist }],
      "primary-type": type,
      count,
      "first-release-date": date,
    });
    const rows = [
      row(1, "Kissland", "Emit", "Album", 1, "2026-03-27"),
      row(2, "Before Kiss Land", "The Weeknd", "Album", 8, "2013"),
      row(3, "Kiss Land", "The Weeknd", "Single", 30, "2013-05-17"),
      row(4, "Kiss Land", "The Weeknd", "Album", 12, "2013-09-09"),
      row(5, "Kissland Nights", "Artist", "Album", 50, "2016"),
      row(6, "Kissland", "Other", "Album", 1, "2015"),
    ];
    const f = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toContain("/release-group?");
      return Response.json({ "release-groups": rows });
    });
    const api = createMusicBrainz(f);
    const first = await api.search("release-group", q, 1);
    expect(first).toMatchObject([
      {
        name: "Kiss Land",
        artistCredit: "The Weeknd",
        type: "Album",
        firstReleaseDate: "2013-09-09",
      },
    ]);
    const all = await api.search("release-group", q, 10);
    expect(all.slice(0, 4).map((item) => item.artistCredit)).toEqual([
      "The Weeknd",
      "Emit",
      "Other",
      "The Weeknd",
    ]);
    expect(all[3].type).toBe("Single");
    expect(f).toHaveBeenCalledTimes(1);
    const url = new URL(String(f.mock.calls[0][0]));
    expect(url.searchParams.get("query")?.toLowerCase()).toContain(
      'releasegroup:"kiss land"',
    );
  },
);
it("limits split phrases to compact words and keeps artist searches literal", async () => {
  const queries: string[] = [];
  let time = 0;
  const api = createMusicBrainz(
    async (url) => {
      time += 1100;
      queries.push(new URL(String(url)).searchParams.get("query")!);
      return Response.json({ "release-groups": [], artists: [] });
    },
    () => time,
  );
  for (const q of [
    "moonlight",
    "abcdefghijklmnop",
    'a" OR *:*',
    "abcdefghijklmnopq",
  ]) {
    expect(await api.search("release-group", q, 10)).toEqual([]);
  }
  await api.search("artist", "moonlight", 10);
  expect(queries[0]).toContain('releasegroup:"moon light"');
  expect(queries[1].split(" OR ")).toHaveLength(14);
  expect(queries[2]).toBe(String.raw`releasegroup:"a\" OR *:*"`);
  expect(queries[3]).not.toContain(" OR ");
  expect(queries[4]).toBe('artist:"moonlight"');
});
it("paces artist details after search and extracts only supported location metadata", async () => {
  vi.useFakeTimers();
  const artist = {
    id,
    name: "Artist",
    area: { name: "Canada" },
    "begin-area": { name: "Toronto" },
    "sort-name": "Artist, The",
  };
  const f = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ artists: [artist] }))
    .mockResolvedValueOnce(Response.json(artist));
  const api = createMusicBrainz(f);
  expect((await api.search("artist", "Artist", 10))[0].area).toBeUndefined();
  const pending = api.lookup("artist", id);
  await vi.advanceTimersByTimeAsync(999);
  expect(f).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await pending).toMatchObject({
    area: "Canada",
    beginArea: "Toronto",
    sortName: "Artist, The",
  });
  expect(f).toHaveBeenCalledTimes(2);
});

it.each([
  ["inrainbows", "In Rainbows"],
  ["Blonde", "Blonde"],
  ["The Wall", "The Wall"],
])(
  "finds %s beyond the first provider page without additional calls",
  async (q, title) => {
    const rows = Array.from({ length: 43 }, (_, i) => ({
      id: "a74b1b7f-71a5-4011-9441-" + String(i).padStart(12, "0"),
      title: i === 42 ? title : title + " extra",
      "primary-type": "Album",
    }));
    const fetcher = vi.fn(async (url: URL | RequestInfo) => {
      const params = new URL(String(url)).searchParams;
      expect(params.get("query")?.toLowerCase()).toContain(
        'releasegroup:"' + title.toLowerCase() + '"',
      );
      return Response.json({
        "release-groups": rows.slice(0, Number(params.get("limit"))),
      });
    });
    const items = await createMusicBrainz(fetcher).search(
      "release-group",
      q,
      1,
    );
    expect(items.map((item) => item.name)).toEqual([title]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);
