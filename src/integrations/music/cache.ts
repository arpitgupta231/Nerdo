import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { z } from "zod";
import { musicStore, providerEnvironment, type MusicStore } from "./upstash";

type Request = (
  | { source: "itunes:US"; kind: "artist" | "album" }
  | { source: "musicbrainz"; kind: "artist" | "release-group" }
  | { source: "apple-chart:IN"; kind: "album" | "track" }
  | { source: "wikipedia:en"; kind: "artist" }
) &
  ({ id: string } | { q: string; limit: number });

export type Policy<T> = {
  request: Request;
  schema: z.ZodType<T>;
  busy: () => Error;
};

const maxBytes = 64 * 1024;
const leaseSeconds = 70;
const hour = 3600;

function identify(request: Request) {
  const { source, kind } = request;
  const detail = "id" in request;
  const input = detail
    ? ["detail", request.id]
    : ["search", request.q, request.limit];
  const digest = createHash("sha256")
    .update(JSON.stringify([providerEnvironment(), source, kind, ...input]))
    .digest("hex");
  // Fixed slots bound cardinality even for arbitrary searches. Check the
  // complete digest on reads. Both keys share a Redis cluster hash slot.
  const slot =
    parseInt(digest.slice(0, 8), 16) %
    (source === "wikipedia:en" ? 128 : detail ? 1024 : 256);
  const key =
    "nerdo:music:v2:{" +
    providerEnvironment() +
    ":" +
    source +
    ":" +
    input[0] +
    ":" +
    slot +
    "}";
  const seconds = !detail
    ? 300
    : source === "apple-chart:IN"
      ? 900
      : source === "musicbrainz"
        ? 7 * 24 * hour
        : kind === "artist"
          ? hour
          : 24 * hour;
  return { key, digest, seconds };
}

type Load<T> = (skip: () => void) => Promise<T>;
const ignore = () => {};

function report(outcome: "hit" | "miss" | "fill_success" | "fallback") {
  if (process.env.VERCEL_ENV !== "preview") return;
  try {
    console.info(JSON.stringify({ event: "music_cache", outcome }));
  } catch {
    // Diagnostics must never affect a catalogue response.
  }
}

async function fill<T>(
  store: MusicStore,
  { schema, busy, request }: Policy<T>,
  { key, digest, seconds }: ReturnType<typeof identify>,
  load: Load<T>,
) {
  const entryLimit = request.source === "wikipedia:en" ? 4096 : maxBytes;
  const prefix = digest + ":";
  const owner = prefix + randomUUID();
  async function read() {
    const raw = await store.read(key);
    if (!raw?.startsWith(prefix) || Buffer.byteLength(raw) > entryLimit) return;
    try {
      const value = schema.safeParse(JSON.parse(raw.slice(prefix.length))).data;
      if (value !== undefined) report("hit");
      return value;
    } catch {
      return undefined;
    }
  }

  let acquired: boolean;
  let collision = false;
  try {
    const hit = await read();
    if (hit !== undefined) return hit;
    report("miss");
    acquired = await store.acquire(key, owner, leaseSeconds);
    if (!acquired) {
      // A different logical key can hash to this slot. Don't wait on it.
      const other = await store.read(key + ":fill");
      collision = !!other && !other.startsWith(prefix);
      if (!collision) {
        for (const delay of [200, 600, 1500, 3500]) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          const ready = await read();
          if (ready !== undefined) return ready;
        }
      }
    }
  } catch {
    // Never log transport failures or retry a provider through this path.
    report("fallback");
    return load(ignore);
  }
  if (collision) {
    report("fallback");
    return load(ignore);
  }
  if (!acquired) throw busy();

  let data = "";
  try {
    // A previous owner may have published between the initial GET and SET.
    const ready = await read().catch(() => {
      report("fallback");
      return undefined;
    });
    if (ready !== undefined) return ready;
    let skip = false;
    const value = await load(() => {
      skip = true;
    });
    if (!skip) {
      const parsed = schema.safeParse(value);
      if (parsed.success) {
        const encoded = prefix + JSON.stringify(parsed.data);
        if (Buffer.byteLength(encoded) <= entryLimit) data = encoded;
      }
    }
    return value;
  } finally {
    // Release on all paths, including partial results and provider errors.
    // A failed command leaves only a short, self-expiring lease.
    try {
      const published = await store.finish(key, owner, data, seconds);
      if (data) report(published ? "fill_success" : "fallback");
    } catch {
      report("fallback");
    }
  }
}

export function createMusicCache(connect: () => MusicStore | undefined) {
  const pending = new Map<string, Promise<unknown>>();
  return function cached<T>(policy: Policy<T>, load: Load<T>): Promise<T> {
    let store: MusicStore | undefined;
    try {
      store = connect();
    } catch {
      store = undefined;
    }
    if (!store) {
      report("fallback");
      return load(ignore);
    }
    const identity = identify(policy.request);
    const existing = pending.get(identity.digest);
    if (existing) return existing as Promise<T>;
    if (pending.size >= 32) return Promise.reject(policy.busy());
    const result = fill(store, policy, identity, load).finally(() =>
      pending.delete(identity.digest),
    );
    pending.set(identity.digest, result);
    return result;
  };
}

export const cachedMusic = createMusicCache(musicStore);
