import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { createMusicCache, type Policy } from "@/integrations/music/cache";
import {
  configuredStore,
  storeFromSettings,
  type MusicStore,
} from "@/integrations/music/upstash";

vi.mock("@/integrations/music/upstash", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/integrations/music/upstash")>()),
  musicStore: () => redis,
}));

// Model NX, expiry and conditional publication across independent app instances.
class FakeRedis implements MusicStore {
  entries = new Map<string, { data: string; until: number }>();
  read = vi.fn(async (key: string) => {
    const entry = this.entries.get(key);
    return entry && entry.until > Date.now() ? entry.data : null;
  });
  acquire = vi.fn(async (key: string, owner: string, seconds: number) => {
    const lease = key + ":fill";
    if ((this.entries.get(lease)?.until ?? 0) > Date.now()) return false;
    this.entries.set(lease, {
      data: owner,
      until: Date.now() + seconds * 1000,
    });
    return true;
  });
  finish = vi.fn(
    async (key: string, owner: string, data: string, seconds: number) => {
      const lease = key + ":fill";
      const current = this.entries.get(lease);
      if (current?.data !== owner || current.until <= Date.now()) return false;
      if (data)
        this.entries.set(key, { data, until: Date.now() + seconds * 1000 });
      this.entries.delete(lease);
      return data !== "";
    },
  );
}

let redis: FakeRedis;
const provider = vi.fn();
const instance = () => createMusicCache(() => redis);
const policy: Policy<string> = {
  request: { source: "itunes:US", kind: "artist", id: "42" },
  schema: z.string(),
  busy: () => new Error("busy"),
};

beforeEach(() => {
  vi.useFakeTimers();
  redis = new FakeRedis();
  provider.mockReset();
  vi.stubGlobal("fetch", provider);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

it.each(["production", "development", "Preview", undefined, "preview"])(
  "reports only fixed cache outcomes in exact Preview mode (%s)",
  async (mode) => {
    vi.stubEnv("VERCEL_ENV", mode);
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const cached = instance();
    const load = vi.fn(async () => "private fixture marker");
    await cached(policy, load);
    await cached(policy, load);
    await createMusicCache(() => undefined)(policy, load);
    const expected =
      mode === "preview" ? ["miss", "fill_success", "hit", "fallback"] : [];
    expect(log.mock.calls).toEqual(
      expected.map((outcome) => [
        JSON.stringify({ event: "music_cache", outcome }),
      ]),
    );
  },
);

it("never reports a hit or publication for failed reads, lost leases, skipped fills or errors", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const cached = instance();
  const load = async () => "fixture";
  redis.read.mockRejectedValueOnce(new Error("sensitive marker"));
  await cached(policy, load);
  await cached(policy, async (skip) => {
    skip();
    return "partial";
  });
  await expect(
    cached(policy, async () => {
      throw new Error("upstream");
    }),
  ).rejects.toThrow("upstream");
  redis.finish.mockResolvedValueOnce(false);
  await cached(policy, load);
  redis.entries.clear();
  redis.finish.mockRejectedValueOnce(new Error("sensitive marker"));
  await cached(policy, load);
  expect(log.mock.calls).toEqual(
    ["fallback", "miss", "miss", "miss", "fallback", "miss", "fallback"].map(
      (outcome) => [JSON.stringify({ event: "music_cache", outcome })],
    ),
  );
});

it("disables missing or invalid configuration and passes through without Redis", async () => {
  expect(configuredStore()).toBeUndefined();
  expect(configuredStore("https://fixture.upstash.io")).toBeUndefined();
  expect(
    configuredStore("http://fixture.upstash.io", "fixture"),
  ).toBeUndefined();
  expect(
    configuredStore("https://fixture.upstash.io.example.org", "fixture"),
  ).toBeUndefined();
  const direct = createMusicCache(() => undefined);
  const load = vi.fn(async () => "public");
  await direct(policy, load);
  await direct(policy, load);
  expect(load).toHaveBeenCalledTimes(2);
  expect(provider).not.toHaveBeenCalled();
});

const primary = {
  UPSTASH_REDIS_REST_URL: "https://primary.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "primary-fixture",
};
const kv = {
  KV_REST_API_URL: "https://secondary.upstash.io",
  KV_REST_API_TOKEN: "secondary-fixture",
};

it.each([
  ["primary alone", primary, "primary"],
  ["KV alone", kv, "secondary"],
  ["both complete", { ...kv, ...primary }, "primary"],
  [
    "partial primary",
    { ...kv, UPSTASH_REDIS_REST_URL: primary.UPSTASH_REDIS_REST_URL },
    "secondary",
  ],
  [
    "invalid primary",
    { ...kv, ...primary, UPSTASH_REDIS_REST_TOKEN: " " },
    "secondary",
  ],
] as const)(
  "uses a matching REST pair for %s",
  async (_, settings, selected) => {
    const store = storeFromSettings(settings);
    provider.mockResolvedValueOnce(Response.json({ result: null }));
    await store!.read("slot");
    expect(provider).toHaveBeenCalledTimes(1);
    const [url, init] = provider.mock.calls[0];
    expect(new URL(url).hostname).toBe(selected + ".upstash.io");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer " + selected + "-fixture",
    );
  },
);

it("disables Redis for mixed pairs, read-only tokens and non-REST URLs", () => {
  for (const settings of [
    {},
    {
      UPSTASH_REDIS_REST_URL: primary.UPSTASH_REDIS_REST_URL,
      KV_REST_API_TOKEN: kv.KV_REST_API_TOKEN,
    },
    {
      KV_REST_API_URL: kv.KV_REST_API_URL,
      UPSTASH_REDIS_REST_TOKEN: primary.UPSTASH_REDIS_REST_TOKEN,
    },
    {
      KV_REST_API_URL: kv.KV_REST_API_URL,
      KV_REST_API_READ_ONLY_TOKEN: "fixture",
    },
    {
      KV_URL: kv.KV_REST_API_URL,
      REDIS_URL: kv.KV_REST_API_URL,
      KV_REST_API_TOKEN: "fixture",
    },
    { ...kv, KV_REST_API_URL: "https://example.invalid" },
  ])
    expect(storeFromSettings(settings)).toBeUndefined();
  expect(provider).not.toHaveBeenCalled();
});

it("serializes NX/EX and an owner-checked publish and release through the SDK with a fake transport", async () => {
  const store = configuredStore("https://fixture.upstash.io", "fixture")!;
  provider
    .mockResolvedValueOnce(Response.json({ result: "OK" }))
    .mockResolvedValueOnce(Response.json({ result: 1 }))
    .mockResolvedValueOnce(Response.json({ result: 'digest:["Música"]' }))
    .mockRejectedValueOnce(new Error("offline"));
  expect(await store.acquire("slot", "owner", 70)).toBe(true);
  expect(await store.finish("slot", "owner", "public", 300)).toBe(true);
  expect(await store.read("slot")).toBe('digest:["Música"]');
  await expect(store.read("slot")).rejects.toThrow("offline");
  expect(provider).toHaveBeenCalledTimes(4);
  const [set, publish] = provider.mock.calls.map(([, init]) =>
    JSON.parse(init.body),
  );
  expect(set).toEqual(["set", "slot:fill", "owner", "nx", "ex", 70]);
  expect(publish).toEqual([
    "eval",
    expect.any(String),
    2,
    "slot:fill",
    "slot",
    "owner",
    "public",
    300,
  ]);
  expect(publish[1]).toMatch(
    /GET.*KEYS\[1\].*~= ARGV\[1\] then return 0.*SET.*KEYS\[2\].*"EX".*ARGV\[3\].*DEL.*KEYS\[1\]/s,
  );
  const options = provider.mock.calls.map(([, init]) => init);
  expect(new Headers(options[2].headers).has("upstash-encoding")).toBe(false);
  expect(options[0]).toMatchObject({
    cache: "no-store",
    method: "POST",
    signal: expect.any(AbortSignal),
  });
  expect(options[1].signal).not.toBe(options[0].signal);
});

it("shares a local promise and lets another instance read the completed fill", async () => {
  const first = instance();
  const gate = Promise.withResolvers<string>();
  const load = vi.fn(() => gate.promise);
  const leader = first(policy, load);
  const local = first(policy, load);
  await vi.advanceTimersByTimeAsync(0);
  const other = instance()(policy, load);
  await vi.advanceTimersByTimeAsync(0);
  gate.resolve("first");
  await vi.advanceTimersByTimeAsync(200);
  expect(await Promise.all([leader, local, other])).toEqual([
    "first",
    "first",
    "first",
  ]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(redis.acquire).toHaveBeenCalledTimes(2);
  expect(redis.finish).toHaveBeenCalledTimes(1);
});

it("bounds waiting, lets an expired lease be replaced and fences late completion", async () => {
  const old = Promise.withResolvers<string>();
  const fresh = Promise.withResolvers<string>();
  const late = instance()(policy, () => old.promise);
  await vi.advanceTimersByTimeAsync(0);
  const follower = vi.fn();
  const timedOut = expect(instance()(policy, follower)).rejects.toThrow("busy");
  await vi.advanceTimersByTimeAsync(5800);
  await timedOut;
  expect(follower).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(70_000);
  const winner = instance()(policy, () => fresh.promise);
  await vi.advanceTimersByTimeAsync(0);
  old.resolve("late");
  expect(await late).toBe("late");
  expect([...redis.entries.keys()]).toEqual([expect.stringMatching(/:fill$/)]);
  fresh.resolve("fresh");
  expect(await winner).toBe("fresh");
  expect(await instance()(policy, follower)).toBe("fresh");
  expect(follower).not.toHaveBeenCalled();
});

it.each(["read", "acquire", "finish"] as const)(
  "fails open once on %s failure",
  async (operation) => {
    redis[operation].mockRejectedValueOnce(new Error("offline"));
    const load = vi.fn(async () => "public");
    expect(await instance()(policy, load)).toBe("public");
    expect(load).toHaveBeenCalledTimes(1);
  },
);

it("releases on upstream failure, rejects oversized UTF-8 entries and rechecks between GET and SET", async () => {
  const cached = instance();
  await expect(
    cached(policy, async () => {
      throw new Error("unavailable");
    }),
  ).rejects.toThrow("unavailable");
  const large = "🎵".repeat(17000);
  expect(await cached(policy, async () => large)).toBe(large);
  expect(redis.entries.size).toBe(0);
  await cached(policy, async () => "winner");
  redis.read.mockResolvedValueOnce(null);
  const load = vi.fn();
  expect(await cached(policy, load)).toBe("winner");
  expect(load).not.toHaveBeenCalled();
  expect(redis.finish.mock.calls.at(-1)?.[2]).toBe("");
});

it("bounds the search keyspace, checks the full digest on collisions and refuses a 33rd pending fill", async () => {
  const cached = instance();
  const search = (q: string): Policy<string> => ({
    ...policy,
    request: { source: "itunes:US", kind: "artist", q, limit: 10 },
  });
  const load = vi.fn(async () => "unreachable");
  const pending = Array.from({ length: 32 }, (_, i) =>
    cached(search(String(i)), async () => String(i)),
  );
  await expect(cached(search("overflow"), load)).rejects.toThrow("busy");
  await Promise.all(pending);
  // 257 distinct inputs necessarily share at least one of 256 slots.
  for (let i = 0; i < 257; i++) {
    const q = "fixture " + i;
    expect(await cached(search(q), async () => q)).toBe(q);
  }
  expect(redis.entries.size).toBeLessThanOrEqual(256);
  expect(load).not.toHaveBeenCalled();
});

const artist = { wrapperType: "artist", artistName: "Fixture", artistId: 42 };
const album = {
  wrapperType: "collection",
  collectionType: "Album",
  collectionId: 42,
  collectionName: "Record",
  artistName: "Fixture",
  artistId: 42,
  trackCount: 1,
  artworkUrl100: "omitted",
};
const song = {
  wrapperType: "track",
  kind: "song",
  trackId: 13,
  collectionId: 42,
  trackName: "Track",
  previewUrl: "omitted",
};
const result = (...results: unknown[]) =>
  Response.json({ resultCount: results.length, results });
const route = async (path: "itunes" | "catalog") => {
  // Retain coverage of the dormant adapter for rollback; the public legacy
  // route now returns 410 and never calls this service.
  const GET =
    path === "itunes"
      ? (await import("@/app/api/v1/music/itunes/route")).GET
      : (await import("@/lib/api/http")).endpoint(async (request) =>
          (await import("@/modules/music-catalog")).readMusicCatalog(
            new URL(request.url).searchParams,
          ),
        );
  return (query: string) =>
    GET(
      new Request(
        "https://example.invalid/api/v1/music/" + path + "?" + query,
        { headers: { "x-fixture": "absent-header" } },
      ),
    );
};

it("uses only mapped public metadata, revalidates stored fields, and expires trimmed searches without sliding", async () => {
  const get = await route("itunes");
  provider.mockImplementation(async () =>
    result({ ...artist, extra: "omitted" }),
  );
  const q = "kind=artist&q=synthetic-query";
  expect((await get(q + "&id=42")).status).toBe(400);
  expect(redis.read).not.toHaveBeenCalled();
  const response = await get(q);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const [entry] = redis.entries.values();
  expect(entry.until - Date.now()).toBe(300_000);
  expect(JSON.stringify([...redis.entries])).not.toMatch(
    /synthetic-query|absent-header|omitted/,
  );
  await vi.advanceTimersByTimeAsync(299_999);
  expect(await (await get(q + "+&limit=10")).json()).toEqual(
    await response.json(),
  );
  expect(provider).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  await get(q);
  await vi.advanceTimersByTimeAsync(3500);
  const [stored] = redis.entries.values();
  stored.data = stored.data.replace(
    '{"provider"',
    '{"previewUrl":"invalid","provider"',
  );
  expect(await (await get(q)).text()).not.toContain("previewUrl");
  await vi.advanceTimersByTimeAsync(3500);
  await get(q + "&limit=1");
  expect(provider).toHaveBeenCalledTimes(4);
});

it("separates equal artist and album IDs and keeps their discographies and tracks for distinct TTLs", async () => {
  const get = await route("itunes");
  provider
    .mockResolvedValueOnce(result(artist, album))
    .mockResolvedValueOnce(result(album, song));
  for (const kind of ["artist", "album"]) {
    const q = "kind=" + kind + "&id=42";
    const body = await (await get(q)).json();
    expect(
      body.data.item[kind === "artist" ? "releases" : "songs"],
    ).toHaveLength(1);
    expect(await (await get(q)).json()).toEqual(body);
    await vi.advanceTimersByTimeAsync(3500);
  }
  expect(redis.finish.mock.calls.map((call) => call[3])).toEqual([3600, 86400]);
  expect(JSON.stringify([...redis.entries])).not.toMatch(
    /artwork|preview|omitted/,
  );
  expect(provider).toHaveBeenCalledTimes(2);
});

it("keeps internal identity verification independent of a cached public result", async () => {
  const get = await route("itunes");
  const { readITunesCatalog } = await import("@/modules/itunes-catalog");
  const q = "kind=album&id=42";
  provider
    .mockResolvedValueOnce(result(album, song))
    .mockResolvedValueOnce(result());
  expect((await get(q)).status).toBe(200);
  await vi.advanceTimersByTimeAsync(3500);
  const reads = redis.read.mock.calls.length;
  await expect(readITunesCatalog(new URLSearchParams(q))).rejects.toMatchObject(
    { status: 404 },
  );
  expect(redis.read).toHaveBeenCalledTimes(reads);
  expect(provider).toHaveBeenCalledTimes(2);
});

it("does not publish empty searches, incomplete tracks, rejected expansion or rate limits", async () => {
  const get = await route("itunes");
  provider
    .mockResolvedValueOnce(result())
    .mockResolvedValueOnce(result({ ...album, trackCount: 2 }, song))
    .mockResolvedValueOnce(result(album))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  expect((await get("kind=artist&q=empty")).status).toBe(200);
  await vi.advanceTimersByTimeAsync(3500);
  expect((await get("kind=album&id=42")).status).toBe(200);
  await vi.advanceTimersByTimeAsync(3500);
  const expanded = get("kind=album&q=Fixture+Missing");
  await vi.advanceTimersByTimeAsync(3500);
  expect((await expanded).status).toBe(200);
  expect((await get("kind=artist&id=42")).status).toBe(429);
  expect(provider).toHaveBeenCalledTimes(4);
  expect(redis.entries.size).toBe(0);
});

const id = "10000000-0000-4000-8000-000000000001";
const release = {
  id: "10000000-0000-4000-8000-000000000002",
  title: "Record",
  "primary-type": "Album",
};
const group = { id, title: "Fixture", releases: [release], tags: ["omitted"] };
it("shares only MusicBrainz core metadata through the dormant adapter and retains complete details for seven days", async () => {
  const get = await route("catalog");
  provider
    .mockResolvedValueOnce(
      Response.json({ artists: [{ id, name: "Fixture" }] }),
    )
    .mockResolvedValueOnce(
      Response.json({
        id,
        name: "Fixture",
        "release-groups": [release],
        rating: 5,
      }),
    )
    .mockResolvedValueOnce(Response.json(group))
    .mockResolvedValueOnce(
      Response.json({
        ...release,
        media: [{ position: 1, tracks: [{ title: "Track", number: "1" }] }],
      }),
    );
  for (const query of [
    "kind=artist&q=Fixture",
    "kind=artist&id=" + id,
    "kind=release-group&id=" + id,
  ]) {
    const first = get(query);
    await vi.advanceTimersByTimeAsync(1200);
    const body = await (await first).json();
    expect(body.data).toBeDefined();
    expect(await (await get(query)).json()).toEqual(body);
    await vi.advanceTimersByTimeAsync(1200);
  }
  expect(redis.finish.mock.calls.map((call) => call[3])).toEqual([
    300, 604800, 604800,
  ]);
  expect(redis.entries.size).toBe(3);
  const data = JSON.stringify([...redis.entries]);
  expect(data).toContain("Track");
  expect(data).not.toMatch(/rating|omitted|tags/);
  expect(provider).toHaveBeenCalledTimes(4);
});

it("keeps direct MusicBrainz verification local and never promotes an aging local hit", async () => {
  const get = await route("catalog");
  const { lookupMusic } = await import("@/modules/music-catalog");
  const sample = { id, name: "Fixture", "release-groups": [release] };
  provider.mockImplementation(async () => Response.json(sample));
  await lookupMusic("artist", id);
  expect(redis.read).not.toHaveBeenCalled();
  const query = "kind=artist&id=" + id;
  await vi.advanceTimersByTimeAsync(299_999);
  expect((await get(query)).status).toBe(200);
  expect(redis.entries.size).toBe(0);
  expect(provider).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(2);
  expect((await get(query)).status).toBe(200);
  expect(redis.entries.size).toBe(1);
  expect(provider).toHaveBeenCalledTimes(2);
});

it("returns a degraded MusicBrainz response without sharing the failed tracklist", async () => {
  const get = await route("catalog");
  provider
    .mockResolvedValueOnce(Response.json(group))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const response = get("kind=release-group&id=" + id);
  await vi.advanceTimersByTimeAsync(1200);
  expect(await (await response).json()).toMatchObject({
    data: { item: { edition: { tracklistUnavailable: true } } },
  });
  expect(redis.entries.size).toBe(0);
});

it("isolates cache entries after moving a Redis resource from Preview to Production", async () => {
  const cache = instance();
  vi.stubEnv("VERCEL_ENV", "preview");
  await cache(policy, async () => "preview");
  vi.stubEnv("VERCEL_ENV", "production");
  const load = vi.fn(async () => "production");
  expect(await cache(policy, load)).toBe("production");
  expect(await cache(policy, load)).toBe("production");
  expect(load).toHaveBeenCalledTimes(1);
  expect([...redis.entries.keys()]).toEqual([
    expect.stringContaining("nerdo:music:v2:{preview:"),
    expect.stringContaining("nerdo:music:v2:{production:"),
  ]);
});

it("waits for a same-key peer through the typical serial iTunes gap", async () => {
  const leader = Promise.withResolvers<string>();
  const value = instance()(policy, () => leader.promise);
  await vi.advanceTimersByTimeAsync(0);
  const load = vi.fn();
  const follower = instance()(policy, load);
  await vi.advanceTimersByTimeAsync(3500);
  leader.resolve("public");
  await vi.advanceTimersByTimeAsync(2300);
  expect(await follower).toBe("public");
  expect(await value).toBe("public");
  expect(load).not.toHaveBeenCalled();
});

it("does not retry a provider after a cache-slot collision and failed fallback", async () => {
  redis.read
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce("another-digest:owner");
  redis.acquire.mockResolvedValueOnce(false);
  const load = vi.fn(async () => {
    throw new Error("provider limited");
  });
  await expect(instance()(policy, load)).rejects.toThrow("provider limited");
  expect(load).toHaveBeenCalledTimes(1);
});

it("reuses one fixed chart identity across instances for fifteen minutes", async () => {
  const policy: Policy<string> = {
    request: { source: "apple-chart:IN", kind: "album", id: "top-albums" },
    schema: z.string(),
    busy: () => new Error("busy"),
  };
  const load = vi.fn(async () => "chart");
  expect(await instance()(policy, load)).toBe("chart");
  expect(await instance()(policy, load)).toBe("chart");
  expect(load).toHaveBeenCalledTimes(1);
  expect(redis.finish).toHaveBeenCalledWith(
    expect.any(String),
    expect.any(String),
    expect.any(String),
    900,
  );
});

it("keeps the fixed track and album chart cache identities separate", async () => {
  const album: Policy<string> = {
    request: { source: "apple-chart:IN", kind: "album", id: "top-albums" },
    schema: z.string(),
    busy: () => new Error("busy"),
  };
  const track: Policy<string> = {
    ...album,
    request: { source: "apple-chart:IN", kind: "track", id: "top-tracks" },
  };
  const albums = vi.fn(async () => "album chart");
  const tracks = vi.fn(async () => "track chart");
  expect(await instance()(album, albums)).toBe("album chart");
  expect(await instance()(track, tracks)).toBe("track chart");
  expect(await instance()(album, albums)).toBe("album chart");
  expect(await instance()(track, tracks)).toBe("track chart");
  expect(albums).toHaveBeenCalledTimes(1);
  expect(tracks).toHaveBeenCalledTimes(1);
  expect(redis.finish.mock.calls).toHaveLength(2);
  expect(redis.finish.mock.calls.map((call) => call[3])).toEqual([900, 900]);
  expect(
    redis.finish.mock.calls.every((call) =>
      call[0].includes(":apple-chart:IN:"),
    ),
  ).toBe(true);
});
