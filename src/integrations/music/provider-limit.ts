import "server-only";
import { randomUUID } from "node:crypto";
import type { Redis } from "@upstash/redis";
import { redisFromSettings, providerEnvironment } from "./upstash";

type MusicProvider = "musicbrainz" | "itunes" | "genius" | "wikipedia";
const maxDelay = 86_400_000;
const musicLeaseMs = 20_000;
const gaps = {
  musicbrainz: 1000,
  itunes: 3500,
  genius: 60000,
  wikipedia: 1000,
};

// The TTL, measured by Redis, determines admission, not client clocks.
// A negative return means an occupied (in-flight) slot; a positive return is
// a post-request cooldown, which the caller may wait out once if very short.
const acquireMusic = `
local value = redis.call("GET", KEYS[1])
if not value then
  redis.call("SET", KEYS[1], ARGV[1], "PX", ARGV[2])
  return 0
end
local ttl = redis.call("PTTL", KEYS[1])
if ttl < 0 then return -20000 end
if value == "cooldown" then return math.max(1, ttl) end
return -math.max(1, ttl)
`;

const finishMusic = `
if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
redis.call("SET", KEYS[1], "cooldown", "PX", ARGV[2])
return 1
`;

// Only the admitted starts in the last second can occupy the sorted set.
// Redis TIME makes independent server clocks irrelevant; scripts and TTL
// changes are atomic. Keys share one Redis cluster hash tag.
const admitTmdb = `
local pause = redis.call("PTTL", KEYS[2])
if pause == -1 then return 60000 end
if pause > 0 then return pause end
local time = redis.call("TIME")
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", now - 1000)
if redis.call("ZCARD", KEYS[1]) >= 20 then
  local first = redis.call("ZRANGE", KEYS[1], 0, 0, "WITHSCORES")
  return math.max(1, tonumber(first[2]) + 1000 - now)
end
redis.call("ZADD", KEYS[1], now, ARGV[1])
redis.call("PEXPIRE", KEYS[1], 1000)
return 0
`;

const pauseTmdb = `
local ttl = redis.call("PTTL", KEYS[1])
if ttl == -1 then return 0 end
if ttl < tonumber(ARGV[1]) then
  redis.call("SET", KEYS[1], "1", "PX", ARGV[1])
end
return 1
`;

function boundedDelay(ms: number) {
  return Math.min(maxDelay, Math.max(1, Math.ceil(ms)));
}

export function retrySeconds(ms: number) {
  return Math.ceil(boundedDelay(ms) / 1000);
}

export function retryDelay(
  retryAfter: string | null,
  minimum: number,
  now = Date.now(),
) {
  if (!retryAfter) return minimum;
  const value = /^\d+$/.test(retryAfter)
    ? Number(retryAfter) * 1000
    : Date.parse(retryAfter) - now;
  return boundedDelay(Math.max(minimum, Number.isNaN(value) ? 0 : value));
}

export class ProviderAdmissionError extends Error {
  readonly retryAfter: number;
  constructor(
    readonly reason: "busy" | "unavailable",
    delay = 1000,
  ) {
    super("Provider admission " + reason);
    this.retryAfter = retrySeconds(delay);
  }
}

export interface ProviderGate {
  music(
    provider: MusicProvider,
  ): Promise<{ release(pause?: number): Promise<void> }>;
  tmdb(): Promise<void>;
  pauseTmdb(delay: number): Promise<void>;
}

type RedisEval = Pick<Redis, "eval">;

export function createProviderGate(
  redis: RedisEval,
  environment = providerEnvironment(),
): ProviderGate {
  const prefix = "nerdo:provider:v1:{" + environment + ":";
  const pauseKey = prefix + "tmdb}:pause";
  const startsKey = prefix + "tmdb}:starts";
  async function evaluate(
    script: string,
    keys: string[],
    args: (string | number)[],
  ) {
    try {
      const value = await redis.eval(script, keys, args);
      // The shared SDK disables automatic deserialization. Both a JSON number
      // and its decimal form may represent a valid integer result.
      const number =
        typeof value === "string" && /^-?\d+$/.test(value)
          ? Number(value)
          : value;
      if (typeof number !== "number" || !Number.isSafeInteger(number))
        throw new Error("Invalid Redis admission result");
      return number;
    } catch {
      // Fail closed before any upstream fetch if coordination is configured.
      throw new ProviderAdmissionError("unavailable");
    }
  }
  return {
    async music(provider) {
      const key = prefix + provider + "}:request";
      const owner = randomUUID();
      const gap = gaps[provider];
      let wait = await evaluate(acquireMusic, [key], [owner, musicLeaseMs]);
      if (
        provider !== "genius" &&
        provider !== "wikipedia" &&
        wait > 0 &&
        wait <= gap
      ) {
        await new Promise((resolve) => setTimeout(resolve, wait));
        // No unbounded queue or retries; a racing worker is allowed to win.
        wait = await evaluate(acquireMusic, [key], [owner, musicLeaseMs]);
      }
      if (wait !== 0) throw new ProviderAdmissionError("busy", Math.abs(wait));
      return {
        async release(pause = 0) {
          try {
            // Hold the full gap after completion (conservative but cannot
            // exceed the provider's start budget during normal execution).
            await evaluate(
              finishMusic,
              [key],
              [owner, boundedDelay(Math.max(gap, pause))],
            );
          } catch {
            // An uncertain finish leaves the self-expiring lease in place.
          }
        },
      };
    },
    async tmdb() {
      const wait = await evaluate(
        admitTmdb,
        [startsKey, pauseKey],
        [randomUUID()],
      );
      if (wait !== 0) throw new ProviderAdmissionError("busy", Math.abs(wait));
    },
    async pauseTmdb(delay) {
      try {
        await evaluate(pauseTmdb, [pauseKey], [boundedDelay(delay)]);
      } catch {
        // The caller also keeps a local pause; failed admission still fails closed.
      }
    },
  };
}

const credentialNames = [
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "KV_REST_API_READ_ONLY_TOKEN",
] as const;

export function gateFromSettings(settings: Record<string, string | undefined>) {
  const redis = redisFromSettings(settings);
  if (redis) return createProviderGate(redis, providerEnvironment(settings));
  if (
    settings.NERDO_REQUIRE_SHARED_PROVIDER_LIMITS === "true" ||
    credentialNames.some((name) => settings[name] !== undefined)
  ) {
    throw new ProviderAdmissionError("unavailable");
  }
  // Local/development and deliberately unconfigured single-instance operation
  // retain their existing process budgets; this is not a distributed quota.
}

let gate: ProviderGate | undefined;
export function providerGate() {
  if (process.env.NODE_ENV === "test") return;
  return (gate ??= gateFromSettings(process.env));
}
