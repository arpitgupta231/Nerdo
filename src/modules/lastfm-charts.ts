import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { boundedCache } from "@/integrations/tmdb/cache";
import {
  musicStore,
  providerEnvironment,
  type MusicStore,
} from "@/integrations/music/upstash";
import { createLastfmCharts } from "@/providers/lastfm-charts";
import {
  lastfmChart,
  type AvailableLastfmChart,
  type LastfmChart,
  type LastfmChartKind,
} from "./lastfm-charts-contract";

const ttl = 900;
const lease = 20;
const maxBytes = 32 * 1024;
const outage = z.strictObject({
  unavailableUntil: z.number().int().positive(),
});
type Settings = Record<string, string | undefined>;

function unavailable(retry = 60) {
  return new ApiError(
    503,
    "provider_unavailable",
    "Last.fm chart temporarily unavailable.",
    retry,
  );
}

// Enable only after explicit confirmation that the account's terms allow
// display, attribution and a 15-minute cache. This is a server-only switch.
function approvedKey(settings: Settings) {
  const key = settings.LASTFM_API_KEY;
  if (
    settings.NERDO_LASTFM_CHARTS_ENABLED !== "true" ||
    settings.NERDO_LASTFM_CHARTS_USAGE_REVIEWED !== "true" ||
    !key ||
    !/^[A-Za-z0-9]{16,128}$/.test(key)
  )
    return;
  return key;
}

const redisNames = [
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "KV_REST_API_READ_ONLY_TOKEN",
];
function requiresShared(settings: Settings) {
  return (
    settings.VERCEL_ENV === "production" ||
    settings.NERDO_REQUIRE_SHARED_PROVIDER_LIMITS === "true" ||
    redisNames.some((name) => settings[name] !== undefined)
  );
}

async function readShared(
  store: MusicStore,
  key: string,
  kind: LastfmChartKind,
) {
  let raw: string | null;
  try {
    raw = await store.read(key);
  } catch {
    throw unavailable();
  }
  if (!raw || Buffer.byteLength(raw) > maxBytes) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  const paused = outage.safeParse(parsed).data;
  if (paused && paused.unavailableUntil > Date.now())
    throw unavailable(
      Math.min(
        86400,
        Math.max(1, Math.ceil((paused.unavailableUntil - Date.now()) / 1000)),
      ),
    );
  const chart = lastfmChart.safeParse(parsed).data;
  if (chart?.available && chart.kind === kind) return chart;
}

async function sharedLoad(
  store: MusicStore,
  scope: string,
  kind: LastfmChartKind,
  load: () => Promise<AvailableLastfmChart>,
) {
  const key = "nerdo:lastfm:charts:v1:{" + scope + ":" + kind + "}";
  const hit = await readShared(store, key, kind);
  if (hit) return hit;
  const owner = randomUUID();
  try {
    if (!(await store.acquire(key, owner, lease))) throw unavailable(5);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw unavailable();
  }
  let encoded = "";
  let seconds = ttl;
  try {
    // Re-read after acquisition in case a different owner refreshed while
    // this request was waiting. Don't fetch twice after an uncertain write.
    const ready = await readShared(store, key, kind);
    if (ready) return ready;
    const chart = await load();
    const result = lastfmChart.parse(chart);
    if (!result.available || result.kind !== kind) throw unavailable();
    encoded = JSON.stringify(result);
    if (Buffer.byteLength(encoded) > maxBytes) {
      encoded = "";
      throw unavailable();
    }
    return result;
  } catch (error) {
    // Cache only our generic outage sentinel, not the upstream error
    // response, to stop new workers repeatedly hitting a failing provider.
    seconds =
      error instanceof ApiError && error.retryAfter
        ? Math.max(60, Math.min(86400, error.retryAfter))
        : 60;
    encoded = JSON.stringify({ unavailableUntil: Date.now() + seconds * 1000 });
    throw unavailable(seconds);
  } finally {
    try {
      await store.finish(key, owner, encoded, seconds);
    } catch {
      // Never issue a second provider request if cache publication is uncertain.
    }
  }
}

export function createLastfmChartReader(
  load = createLastfmCharts(),
  connect: () => MusicStore | undefined = musicStore,
) {
  const local = boundedCache<AvailableLastfmChart>(2, ttl * 1000);
  const pending = new Map<string, Promise<AvailableLastfmChart>>();
  return async function read(
    kind: LastfmChartKind,
    params: URLSearchParams,
    settings: Settings = process.env,
  ): Promise<LastfmChart> {
    if (params.size)
      throw new ApiError(
        400,
        "invalid_request",
        "This chart has no query parameters.",
      );
    const key = approvedKey(settings);
    if (!key) return { available: false, kind };

    let store: MusicStore | undefined;
    try {
      store = connect();
    } catch {
      throw unavailable();
    }
    if (!store) {
      if (requiresShared(settings)) throw unavailable();
      // Deliberately unconfigured local/Preview only: one request per chart
      // per process and cache window. This is not a distributed quota.
      return local(kind, () => load(kind, key));
    }
    const scope = providerEnvironment(settings);
    const slot = scope + ":" + kind;
    const existing = pending.get(slot);
    if (existing) return existing;
    const result = sharedLoad(store, scope, kind, () =>
      load(kind, key),
    ).finally(() => pending.delete(slot));
    pending.set(slot, result);
    return result;
  };
}

export const readLastfmChart = createLastfmChartReader();
