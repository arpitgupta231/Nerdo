import "server-only";
import { representative, mediaFor } from "./music-edition";
import { z } from "zod";
import { mbid, type MusicItem, type MusicKind } from "@/modules/music-contract";

export class MusicBrainzError extends Error {
  constructor(readonly reason: "busy" | "unavailable" | "invalid" | "missing") {
    super(reason);
  }
}

const text = z.string().trim().min(1).max(2000);
const entity = z.object({
  id: mbid,
  name: z.unknown().optional(),
  title: z.unknown().optional(),
  disambiguation: z.unknown().optional(),
  type: z.unknown().optional(),
  country: z.unknown().optional(),
  "primary-type": z.unknown().optional(),
  "first-release-date": z.unknown().optional(),
  "artist-credit": z.unknown().optional(),
});

function optional(value: unknown) {
  return text.safeParse(value).data ?? null;
}

function normalize(kind: MusicKind, data: unknown): MusicItem {
  const raw = entity.parse(data);
  const artist = kind === "artist";
  const credits = z
    .array(z.object({ name: text, joinphrase: z.string().max(100).optional() }))
    .max(100)
    .safeParse(raw["artist-credit"]).data;
  return {
    provider: "musicbrainz",
    id: raw.id,
    kind,
    name: text.parse(artist ? raw.name : raw.title),
    disambiguation: optional(raw.disambiguation),
    type: optional(artist ? raw.type : raw["primary-type"]),
    country: artist
      ? (z
          .string()
          .regex(/^[A-Z]{2}$/)
          .safeParse(raw.country).data ?? null)
      : null,
    firstReleaseDate: artist
      ? null
      : (z
          .string()
          .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/)
          .safeParse(raw["first-release-date"]).data ?? null),
    artistCredit: artist
      ? null
      : optional(
          credits
            ?.map(({ name, joinphrase }) => name + (joinphrase ?? ""))
            .join(""),
        ),
  };
}

// A single prototype server process shares one upstream budget. Retries hold the same active slot.
export function createMusicBrainz(
  fetcher: typeof fetch = (...args) => fetch(...args),
  now = () => performance.now(),
) {
  let nextStart = -Infinity;
  const cache = new Map<string, { until: number; items: MusicItem[] }>();
  const active = new Map<string, Promise<MusicItem[]>>();

  async function fetchJson(
    url: URL,
    lookup: boolean,
    retry = true,
  ): Promise<unknown> {
    async function retryOnce(delay = 1100) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchJson(url, lookup, false);
    }
    // The active slot stays reserved across both lookups and any retry.
    while (now() < nextStart)
      await new Promise((resolve) =>
        setTimeout(resolve, Math.ceil(nextStart - now())),
      );
    nextStart = now() + 1000;
    let response: Response;
    try {
      response = await fetcher(url, {
        cache: "default",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        headers: {
          Accept: "application/json",
          "User-Agent": "Nerdo/0.1.0 (https://github.com/arpitgupta231/Nerdo)",
        },
      });
    } catch {
      if (retry) return retryOnce();
      throw new MusicBrainzError("unavailable");
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      if (
        retry &&
        [502, 504].includes(response.status) &&
        !response.headers.has("retry-after")
      )
        return retryOnce();
      const wait = response.headers.get("retry-after");
      if (retry && response.status === 503 && wait && /^[1-5]$/.test(wait))
        return retryOnce(Number(wait) * 1000 + 200);
      if (lookup && response.status === 404)
        throw new MusicBrainzError("missing");
      throw new MusicBrainzError(
        response.status === 429 || response.status >= 500
          ? "unavailable"
          : "invalid",
      );
    }
    try {
      return await response.json();
    } catch (error) {
      throw new MusicBrainzError(
        error instanceof SyntaxError ? "invalid" : "unavailable",
      );
    }
  }
  async function load(
    url: URL,
    kind: MusicKind,
    lookup?: string,
  ): Promise<MusicItem[]> {
    const payload = await fetchJson(url, !!lookup);
    try {
      if (lookup) {
        // MusicBrainz may resolve a merged MBID to its canonical replacement.
        const item = normalize(kind, payload);
        const edition =
          kind === "release-group" ? representative(payload) : undefined;
        if (edition) {
          item.edition = edition;
          const release = new URL(
            "https://musicbrainz.org/ws/2/release/" + edition.id,
          );
          release.searchParams.set("fmt", "json");
          release.searchParams.set("inc", "recordings+artist-credits");
          try {
            edition.media = mediaFor(
              await fetchJson(release, true),
              edition.id,
            );
          } catch (error) {
            edition.tracklistUnavailable = !(
              error instanceof MusicBrainzError && error.reason === "missing"
            );
          }
        }
        return [item];
      }
      const batch = z
        .object({
          [kind === "artist" ? "artists" : "release-groups"]: z
            .array(z.unknown())
            .max(20),
        })
        .parse(payload);
      const items = Object.values(batch)[0].map((row) => normalize(kind, row));
      // The same canonical ID can occur more than once after upstream merges.
      return items.filter(
        (item, index) => items.findIndex(({ id }) => id === item.id) === index,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        ["AbortError", "TimeoutError"].includes(error.name)
      )
        throw new MusicBrainzError("unavailable");
      throw new MusicBrainzError("invalid");
    }
  }

  async function read(url: URL, kind: MusicKind, lookup?: string) {
    const key = url.href;
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      if (hit.until > now()) {
        cache.set(key, hit);
        return hit.items;
      }
    }
    const pending = active.get(key);
    if (pending) return pending;
    const start = now();
    if (
      (start < nextStart && !(lookup && kind === "release-group")) ||
      active.size >= 1
    )
      throw new MusicBrainzError("busy");

    const result = load(url, kind, lookup);
    active.set(key, result);
    try {
      const items = await result;
      if (items[0]?.edition?.tracklistUnavailable) return items;
      cache.set(key, { until: now() + 5 * 60_000, items });
      if (cache.size > 128) cache.delete(cache.keys().next().value!);
      return items;
    } finally {
      active.delete(key);
    }
  }

  return {
    search(kind: MusicKind, q: string, limit: number) {
      const url = new URL("https://musicbrainz.org/ws/2/" + kind);
      // Plain text: do not expose the provider's query language.
      url.search = new URLSearchParams({
        fmt: "json",
        query:
          (kind === "artist" ? "artist" : "releasegroup") +
          ':"' +
          q.replace(/["\\]/g, "\\$&") +
          '"',
        limit: String(limit),
      }).toString();
      return read(url, kind);
    },
    async lookup(kind: MusicKind, id: string) {
      const url = new URL("https://musicbrainz.org/ws/2/" + kind + "/" + id);
      url.searchParams.set("fmt", "json");
      if (kind === "release-group")
        url.searchParams.set("inc", "artist-credits+releases");
      const [result] = await read(url, kind, id);
      return result;
    },
  };
}

export const musicBrainz = createMusicBrainz();
