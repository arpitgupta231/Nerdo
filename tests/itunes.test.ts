import { afterEach, expect, it, vi } from "vitest";
import { createITunes } from "@/providers/itunes";
import { GET as legacy } from "@/app/api/v1/music/catalog/route";
import { command } from "@/modules/feed-contract";

const artist = {
  wrapperType: "artist",
  artistName: "Example",
  artistId: 42,
  primaryGenreName: "Pop",
  artistLinkUrl: "https://music.apple.com/us/artist/example/42?uo=4",
};
const album = {
  wrapperType: "collection",
  collectionType: "Album",
  collectionName: "Example Album",
  collectionId: 53,
  artistName: "Example",
  artistId: 42,
  trackCount: 2,
  releaseDate: "2020-01-01T08:00:00Z",
  collectionExplicitness: "cleaned",
  collectionViewUrl: "https://music.apple.com/us/album/example/53?uo=4",
  artworkUrl100: "https://example.invalid/art",
};
const song = {
  wrapperType: "track",
  kind: "song",
  trackName: "Finale",
  trackId: 3,
  discNumber: 2,
  trackNumber: 1,
  collectionId: 53,
  trackTimeMillis: 93000,
  previewUrl: "https://example.invalid/preview",
};
const result = (...results: unknown[]) =>
  new Response(JSON.stringify({ resultCount: results.length, results }), {
    headers: { "content-type": "text/javascript; charset=utf-8" },
  });
const request = (query: string) =>
  new Request("http://127.0.0.1/api/v1/music/itunes?" + query);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

it("rejects mixed identities, ambiguous parameters and malformed queries before any provider call", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  const { GET } = await import("@/app/api/v1/music/itunes/route");
  for (const q of [
    "kind=release-group&q=hi",
    "kind=artist&id=0",
    "kind=album&id=01",
    "kind=artist&id=1e2",
    "kind=artist&id=9007199254740992",
    "kind=artist&id=10000000-0000-4000-8000-000000000008",
    "kind=album&id=53&limit=2",
    "kind=album&id=53&q=hi",
    "kind=album&q=x",
    "kind=artist&q=ab&q=cd",
    "kind=artist&q=ab%00",
    "kind=album&q=ab&limit=21",
    "kind=album&q=ab&limit=01",
    "kind=artist&q=ab&country=CA",
    "kind=album&q=" + "a".repeat(101),
  ])
    expect((await GET(request(q))).status, q).toBe(400);
  expect(
    (
      await legacy(
        new Request("http://127.0.0.1/api/v1/music/catalog?kind=artist&id=42"),
      )
    ).status,
  ).toBe(400);
  expect(
    command.safeParse({
      action: "post",
      body: "Hello",
      audience: "private",
      attachment: { kind: "album", id: "53" },
    }).success,
  ).toBe(false);
  expect(f).not.toHaveBeenCalled();
});

it("searches US music with a literal term and keeps same-name artist IDs distinct", async () => {
  const f = vi
    .fn()
    .mockResolvedValue(
      result(artist, artist, { ...artist, artistId: 43 }, album),
    );
  vi.stubGlobal("fetch", f);
  const { GET } = await import("@/app/api/v1/music/itunes/route");
  const response = await GET(request("kind=artist&q=+A+%26+B+&limit=4"));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(f).toHaveBeenCalledTimes(1);
  expect(String(f.mock.calls[0][0])).toBe(
    "https://itunes.apple.com/search?term=A+%26+B&media=music&entity=musicArtist&limit=20&country=US",
  );
  expect(f.mock.calls[0][1]).toMatchObject({
    redirect: "error",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const item = {
    provider: "itunes",
    kind: "artist",
    id: "42",
    name: "Example",
    genre: "Pop",
    storeUrl: "https://music.apple.com/us/artist/example/42",
  };
  expect(await response.json()).toEqual({
    data: { items: [item, { ...item, id: "43", storeUrl: null }] },
  });
});

it("keeps album editions separate and discards artwork, unsafe links and optional bad fields", async () => {
  const f = vi.fn().mockResolvedValue(
    result(
      album,
      {
        ...album,
        collectionId: 54,
        collectionExplicitness: "explicit",
        releaseDate: "bad",
        collectionViewUrl:
          "https://music.apple.com.attacker.invalid/us/album/example/54",
      },
      { ...album, collectionId: Number.MAX_SAFE_INTEGER + 1 },
    ),
  );
  const items = await createITunes(f).search("album", "Example", 10);
  expect(String(f.mock.calls[0][0])).toBe(
    "https://itunes.apple.com/search?term=Example&media=music&entity=album&limit=50&country=US",
  );
  const first = {
    kind: "album",
    provider: "itunes",
    id: "53",
    name: "Example Album",
    artistId: "42",
    artistCredit: "Example",
    trackCount: 2,
    genre: null,
    advisory: "cleaned",
    releaseDate: "2020-01-01",
    storeUrl: "https://music.apple.com/us/album/example/53",
  };
  expect(items).toEqual([
    first,
    {
      ...first,
      id: "54",
      releaseDate: null,
      advisory: "explicit",
      storeUrl: null,
    },
  ]);
  expect(f).toHaveBeenCalledTimes(1);
});

it("limits each lookup to its own linked collections or songs and orders discs", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      result(
        artist,
        album,
        { ...album, collectionId: 78, artistId: 88 },
        album,
        song,
      ),
    )
    .mockResolvedValueOnce(
      result(
        album,
        song,
        song,
        {
          ...song,
          trackId: 2,
          trackName: "Intro",
          discNumber: 1,
          trackTimeMillis: 0,
        },
        { ...song, trackId: 8, discNumber: null },
        { ...song, trackId: 5, kind: "music-video" },
        { ...song, trackId: 7, collectionId: 54 },
      ),
    );
  const api = createITunes(f);
  const a = await api.lookup("artist", "42");
  expect(a).toMatchObject({
    kind: "artist",
    releases: [{ id: "53", name: "Example Album" }],
  });
  const pending = api.lookup("album", "53");
  await vi.advanceTimersByTimeAsync(3499);
  expect(f).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  const b = await pending;
  expect(b).toMatchObject({
    kind: "album",
    songs: [
      { id: "2", name: "Intro", disc: 1, number: 1, durationMs: null },
      { id: "3", name: "Finale", disc: 2, number: 1, durationMs: 93000 },
      { id: "8", disc: null },
    ],
  });
  expect(JSON.stringify([a, b])).not.toMatch(
    /preview|artwork|example\.invalid/i,
  );
  expect(f.mock.calls.map(([url]) => String(url))).toEqual([
    "https://itunes.apple.com/lookup?id=42&entity=album&limit=25&country=US",
    "https://itunes.apple.com/lookup?id=53&entity=song&limit=200&country=US",
  ]);
});

it.each([
  [() => result(), 404, "not_found"],
  [() => new Response(null, { status: 404 }), 404, "not_found"],
  [() => result(album), 502, "provider_error"],
  [() => result({ ...artist, artistId: 43 }), 502, "provider_error"],
  [() => Response.json({ resultCount: 1, results: [] }), 502, "provider_error"],
  [() => new Response("internal"), 502, "provider_error"],
  [
    () => new Response("internal", { status: 503 }),
    503,
    "provider_unavailable",
  ],
  [
    () => {
      throw new Error("internal");
    },
    503,
    "provider_unavailable",
  ],
  [() => new Response(null, { status: 429 }), 429, "rate_limited"],
] as const)(
  "sanitizes lookup failures from %s to HTTP %i (%s)",
  async (reply, status, code) => {
    const f = vi.fn(reply);
    vi.stubGlobal("fetch", f);
    const { GET } = await import("@/app/api/v1/music/itunes/route");
    const response = await GET(request("kind=artist&id=42"));
    expect(response.status).toBe(status);
    const body = await response.json();
    expect(body).toMatchObject({ error: { code } });
    expect(JSON.stringify(body)).not.toContain("internal");
    expect(f).toHaveBeenCalledTimes(1);
  },
);
it.each([403, 429, 503])(
  "stops on HTTP %i and honors provider cooldown without retrying",
  async (status) => {
    vi.useFakeTimers();
    const f = vi
      .fn()
      .mockResolvedValue(
        new Response(null, { status, headers: { "retry-after": "120" } }),
      );
    const api = createITunes(f);
    await expect(api.search("artist", "Example", 10)).rejects.toMatchObject({
      reason: "limited",
    });
    await vi.advanceTimersByTimeAsync(119999);
    await expect(api.lookup("album", "53")).rejects.toMatchObject({
      reason: "limited",
    });
    expect(f).toHaveBeenCalledTimes(1);
  },
);

const carti = { ...artist, artistName: "Playboi Carti", artistId: 982372505 };
const single = {
  ...album,
  collectionName: "Miss The Rage - Single",
  artistName: "Trippie Redd & Playboi Carti",
  trackCount: 1,
};
const credited = {
  ...album,
  collectionId: 55,
  artistName: carti.artistName,
  artistId: carti.artistId,
  collectionName: "Other - Single",
  trackCount: 1,
};
const music = {
  ...credited,
  collectionId: 1802175271,
  collectionName: "MUSIC",
  trackCount: 30,
};
it.each(["MUSIC playboi carti", "Playboi Carti - MUSIC"])(
  "recovers %s from the credited artist before cutting off results",
  async (q) => {
    vi.useFakeTimers();
    const f = vi
      .fn()
      .mockResolvedValueOnce(
        result(
          single,
          {
            ...single,
            collectionId: 56,
            collectionName: "4 The People (feat. Playboi Carti) - Single",
            artistName: "Ethereal",
          },
          {
            ...single,
            collectionId: 57,
            collectionName: "Timeless - Single",
            artistName: "The Weeknd & Playboi Carti",
          },
          credited,
        ),
      )
      .mockResolvedValueOnce(
        result(
          carti,
          { ...music, artistId: 1, collectionId: 33 },
          credited,
          music,
        ),
      );
    vi.stubGlobal("fetch", f);
    const { GET } = await import("@/app/api/v1/music/itunes/route");
    const response = GET(
      request(String(new URLSearchParams({ kind: "album", q, limit: "1" }))),
    );
    await vi.advanceTimersByTimeAsync(3500);
    expect((await (await response).json()).data.items).toMatchObject([
      { id: "1802175271", name: "MUSIC", artistId: "982372505" },
    ]);
    expect(f).toHaveBeenCalledTimes(2);
    expect(String(f.mock.calls[1][0])).toContain(
      "lookup?id=982372505&entity=album",
    );
  },
);
it("ranks exact album and artist credits above a single and unrelated namesakes", async () => {
  const f = vi
    .fn()
    .mockResolvedValue(
      result(
        { ...music, artistName: "Other", artistId: 13, collectionId: 4 },
        { ...credited, collectionName: "MUSIC - Single" },
        music,
      ),
    );
  const a = await createITunes(f).search("album", "music Playboi CARTI", 2);
  expect(a.map((x) => x.id)).toEqual(["1802175271", "55"]);
  expect(f).toHaveBeenCalledOnce();
});
it("does not choose among same-name artist IDs or use a collaboration as a solo ID", async () => {
  const f = vi
    .fn()
    .mockResolvedValue(
      result(single, credited, { ...credited, collectionId: 56, artistId: 35 }),
    );
  await createITunes(f).search("album", "MUSIC Playboi Carti", 10);
  expect(f).toHaveBeenCalledOnce();
});
it("keeps the original results if expansion is unavailable", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(result(credited))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const items = createITunes(f).search("album", "MUSIC Playboi Carti", 10);
  await vi.advanceTimersByTimeAsync(3500);
  expect(await items).toMatchObject([{ id: "55" }]);
  expect(f).toHaveBeenCalledTimes(2);
});
it.each([
  "Playboi Carti",
  "Frank Ocean",
  "The Weeknd",
  "Travis Scott",
  "Don Toliver",
  "Kanye West",
  "Ye",
])("puts an exact artist first without alias merging for %s", async (name) => {
  const f = vi.fn().mockResolvedValue(
    result(
      { ...artist, artistId: 55, artistName: name + " Fans" },
      {
        ...artist,
        artistName: name === "Ye" ? "Kanye West" : "Ye",
        artistId: 99,
      },
      { ...artist, artistName: name },
    ),
  );
  expect(
    (await createITunes(f).search("artist", name.toLowerCase(), 1))[0].id,
  ).toBe("42");
});
