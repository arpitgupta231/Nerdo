import { afterEach, expect, it, vi } from "vitest";
import type { Redis } from "@upstash/redis";
import {
  createProviderGate,
  gateFromSettings,
  retryDelay,
  retrySeconds,
} from "@/integrations/music/provider-limit";
import { createITunes } from "@/providers/itunes";
import { createMusicBrainz } from "@/providers/musicbrainz";

type Lease = { value: string; expires: number };

// Simulate a separate Redis service shared by two app instances. The tests
// model the atomic Lua effects; they do not contact providers or hosted Redis.
class FakeAdmission {
  keys = new Map<string, Lease>();
  starts = new Map<string, number[]>();
  current(key: string) {
    const entry = this.keys.get(key);
    if (entry && entry.expires > Date.now()) return entry;
    this.keys.delete(key);
  }
  eval = vi.fn(
    async (script: string, keys: string[], args: (string | number)[]) => {
      const key = keys[0];
      const now = Date.now();
      if (script.includes("local value = redis.call")) {
        const existing = this.current(key);
        if (existing)
          return (
            (existing.value === "cooldown" ? 1 : -1) * (existing.expires - now)
          );
        this.keys.set(key, {
          value: String(args[0]),
          expires: now + Number(args[1]),
        });
        return 0;
      }
      if (script.includes("~= ARGV[1]")) {
        if (this.current(key)?.value !== args[0]) return 0;
        this.keys.set(key, {
          value: "cooldown",
          expires: now + Number(args[1]),
        });
        return 1;
      }
      if (script.includes("ZREMRANGEBYSCORE")) {
        const pause = this.current(keys[1]);
        if (pause) return pause.expires - now;
        const starts = (this.starts.get(key) ?? []).filter(
          (start) => start > now - 1000,
        );
        if (starts.length >= 20) return starts[0] + 1000 - now;
        starts.push(now);
        this.starts.set(key, starts);
        return 0;
      }
      if (script.includes("if ttl < tonumber")) {
        const ttl = (this.current(key)?.expires ?? now) - now;
        if (ttl < Number(args[0]))
          this.keys.set(key, { value: "1", expires: now + Number(args[0]) });
        return 1;
      }
      throw Error("Unexpected script");
    },
  );
  gate(environment: "preview" | "production" = "preview") {
    return createProviderGate(
      this as unknown as Pick<Redis, "eval">,
      environment,
    );
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("allows one in-flight iTunes request, then waits once through a bounded cooldown", async () => {
  vi.useFakeTimers();
  const fake = new FakeAdmission();
  const first = fake.gate();
  const second = fake.gate();
  const lease = await first.music("itunes");
  await expect(second.music("itunes")).rejects.toMatchObject({
    reason: "busy",
    retryAfter: 20,
  });
  await lease.release();
  const next = second.music("itunes");
  await vi.advanceTimersByTimeAsync(3499);
  expect(fake.eval).toHaveBeenCalledTimes(4);
  await vi.advanceTimersByTimeAsync(1);
  const nextLease = await next;
  expect(fake.eval).toHaveBeenCalledTimes(5);
  await nextLease.release();
});

it("isolates providers and environments, and fences expired owners", async () => {
  vi.useFakeTimers();
  const fake = new FakeAdmission();
  const preview = fake.gate();
  const production = fake.gate("production");
  const old = await preview.music("itunes");
  await preview.music("musicbrainz");
  await production.music("itunes");
  await vi.advanceTimersByTimeAsync(20_001);
  const winner = await preview.music("itunes");
  await old.release(60_000);
  await expect(preview.music("itunes")).rejects.toMatchObject({
    reason: "busy",
    retryAfter: 20,
  });
  await winner.release();
  expect([...fake.keys.keys()]).toEqual(
    expect.arrayContaining([
      "nerdo:provider:v1:{preview:itunes}:request",
      "nerdo:provider:v1:{production:itunes}:request",
      "nerdo:provider:v1:{preview:musicbrainz}:request",
    ]),
  );
});

it("shares a provider Retry-After across distinct iTunes factory instances", async () => {
  vi.useFakeTimers();
  const fake = new FakeAdmission();
  const upstream = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "120" } }),
    )
    .mockResolvedValueOnce(Response.json({ resultCount: 0, results: [] }));
  const first = createITunes(upstream, () => fake.gate());
  const second = createITunes(upstream, () => fake.gate());
  await expect(first.search("artist", "Fixture", 10)).rejects.toMatchObject({
    reason: "limited",
    retryAfter: 120,
  });
  await vi.advanceTimersByTimeAsync(116_000);
  await expect(second.search("artist", "Different", 10)).rejects.toMatchObject({
    reason: "limited",
    retryAfter: 4,
  });
  // Once the short remaining cooldown elapses the next call can obtain a permit.
  await vi.advanceTimersByTimeAsync(4000);
  expect(await second.search("artist", "Different", 10)).toEqual([]);
  expect(upstream).toHaveBeenCalledTimes(2);
});

it("re-admits each MusicBrainz gateway retry rather than retaining the shared lease", async () => {
  vi.useFakeTimers();
  const fake = new FakeAdmission();
  const upstream = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 504 }))
    .mockResolvedValueOnce(Response.json({ artists: [] }));
  const first = createMusicBrainz(
    upstream,
    () => Date.now(),
    () => fake.gate(),
  );
  const response = first.search("artist", "Fixture", 10);
  await vi.advanceTimersByTimeAsync(1100);
  expect(await response).toEqual([]);
  expect(upstream).toHaveBeenCalledTimes(2);
  expect(
    fake.eval.mock.calls.filter(([script]) =>
      script.includes("local value = redis.call"),
    ),
  ).toHaveLength(2);
});

it("fails closed on unknown, failed, or partially configured Redis admission", async () => {
  const fake = new FakeAdmission();
  const f = vi.fn();
  fake.eval.mockRejectedValueOnce(Error("private transport failure"));
  const api = createITunes(f, () => fake.gate());
  await expect(api.search("artist", "Example", 10)).rejects.toMatchObject({
    reason: "unavailable",
    retryAfter: 1,
  });
  expect(f).not.toHaveBeenCalled();
  fake.eval.mockResolvedValueOnce(NaN);
  await expect(fake.gate().tmdb()).rejects.toMatchObject({
    reason: "unavailable",
  });
  expect(gateFromSettings({})).toBeUndefined();
  expect(() =>
    gateFromSettings({ NERDO_REQUIRE_SHARED_PROVIDER_LIMITS: "true" }),
  ).toThrow("Provider admission unavailable");
  expect(() =>
    gateFromSettings({ KV_REST_API_URL: "https://example.upstash.io" }),
  ).toThrow("Provider admission unavailable");
});

it("admits at most twenty TMDB starts in any rolling second and preserves the longer pause", async () => {
  vi.useFakeTimers();
  const fake = new FakeAdmission();
  const first = fake.gate();
  const second = fake.gate();
  await Promise.all(
    Array.from({ length: 20 }, (_, i) => (i % 2 ? first : second).tmdb()),
  );
  await expect(second.tmdb()).rejects.toMatchObject({
    reason: "busy",
    retryAfter: 1,
  });
  await vi.advanceTimersByTimeAsync(999);
  await expect(first.tmdb()).rejects.toMatchObject({ reason: "busy" });
  await vi.advanceTimersByTimeAsync(1);
  await second.tmdb();
  await first.pauseTmdb(5000);
  await second.pauseTmdb(1000);
  await expect(second.tmdb()).rejects.toMatchObject({
    reason: "busy",
    retryAfter: 5,
  });
  await vi.advanceTimersByTimeAsync(5000);
  await first.tmdb();
});

it("bounds retry advice without reflecting arbitrary upstream header content", () => {
  expect(retryDelay("garbage", 1000)).toBe(1000);
  expect(retryDelay("1", 60_000)).toBe(60_000);
  expect(retryDelay("99999999999999999999999", 1000)).toBe(86_400_000);
  expect(
    retryDelay(
      "Tue, 01 Jan 2030 00:00:02 GMT",
      1000,
      Date.parse("2030-01-01T00:00:00Z"),
    ),
  ).toBe(2000);
  expect(retrySeconds(1)).toBe(1);
});
