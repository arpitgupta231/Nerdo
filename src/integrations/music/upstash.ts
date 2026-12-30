import "server-only";
import { Redis } from "@upstash/redis";

// One atomic operation fences both publication and cleanup. A prior owner
// that finishes after expiry cannot overwrite or unlock its successor.
const finish = `
if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end
if ARGV[2] ~= "" then redis.call("SET", KEYS[2], ARGV[2], "EX", ARGV[3]) end
return redis.call("DEL", KEYS[1])
`;

export interface MusicStore {
  read(key: string): Promise<string | null>;
  acquire(key: string, owner: string, seconds: number): Promise<boolean>;
  finish(
    key: string,
    owner: string,
    data: string,
    seconds: number,
  ): Promise<boolean>;
}

export function upstashStore(redis: Redis): MusicStore {
  return {
    read: (key) => redis.get<string>(key),
    async acquire(key, owner, seconds) {
      return (
        (await redis.set(key + ":fill", owner, { nx: true, ex: seconds })) ===
        "OK"
      );
    },
    async finish(key, owner, data, seconds) {
      const released = await redis.eval(
        finish,
        [key + ":fill", key],
        [owner, data, seconds],
      );
      // The script returns 1 only after the owner completes SET (if any) and DEL.
      return data !== "" && released === 1;
    },
  };
}

export function configuredRedis(
  url?: string,
  token?: string,
): Redis | undefined {
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(url) ||
    !token ||
    /\s/.test(token)
  )
    return;
  return new Redis({
    url,
    token,
    automaticDeserialization: false,
    retry: false,
    cache: "no-store",
    signal: () => AbortSignal.timeout(400),
    enableTelemetry: false,
    enableAutoPipelining: false,
  });
}

export function configuredStore(url?: string, token?: string) {
  const redis = configuredRedis(url, token);
  return redis ? upstashStore(redis) : undefined;
}

export function redisFromSettings(
  settings: Record<string, string | undefined>,
) {
  // Select a complete, valid pair before making any requests. Never combine
  // a database URL from one integration with a token from the other.
  return (
    configuredRedis(
      settings.UPSTASH_REDIS_REST_URL,
      settings.UPSTASH_REDIS_REST_TOKEN,
    ) ?? configuredRedis(settings.KV_REST_API_URL, settings.KV_REST_API_TOKEN)
  );
}

export function storeFromSettings(
  settings: Record<string, string | undefined>,
) {
  const redis = redisFromSettings(settings);
  return redis ? upstashStore(redis) : undefined;
}

let store: MusicStore | undefined;

export function musicStore() {
  if (process.env.NODE_ENV === "test") return;
  return (store ??= storeFromSettings(process.env));
}

export function providerEnvironment(
  settings: Record<string, string | undefined> = process.env,
) {
  return settings.VERCEL_ENV === "production"
    ? "production"
    : settings.VERCEL_ENV === "preview"
      ? "preview"
      : "local";
}
