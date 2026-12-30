import "server-only";
import {
  providerGate,
  ProviderAdmissionError,
  retryDelay,
  retrySeconds,
  type ProviderGate,
} from "@/integrations/music/provider-limit";
import { createHash } from "node:crypto";
import { representative, mediaFor } from "./music-edition";
import { z } from "zod";
import {
  mbid,
  wikidataId,
  type ArtistRelease,
  type MusicItem,
  type MusicKind,
} from "@/modules/music-contract";

export class MusicBrainzError extends Error {
  constructor(
    readonly reason: "busy" | "unavailable" | "invalid" | "missing",
    readonly retryAfter?: number,
  ) {
    super(reason);
  }
}

const text = z.string().trim().min(1).max(2000);
const area = z.object({ name: text });
const entity = z.object({
  id: mbid,
  name: z.unknown().optional(),
  title: z.unknown().optional(),
  disambiguation: z.unknown().optional(),
  type: z.unknown().optional(),
  area: z.unknown().optional(),
  "begin-area": z.unknown().optional(),
  "sort-name": z.unknown().optional(),
  country: z.unknown().optional(),
  "primary-type": z.unknown().optional(),
  "first-release-date": z.unknown().optional(),
  "artist-credit": z.unknown().optional(),
  "release-groups": z.unknown().optional(),
  relations: z.unknown().optional(),
});

const wikidataRelationship = {
  artist: "689870a4-a1e4-4912-b17f-7b2664215698",
  "release-group": "b988d08c-5d86-4a57-9557-c83b399e3580",
};

function linkedItem(kind: MusicKind, relations: unknown) {
  if (!Array.isArray(relations)) return;
  const ids = new Set<string>();
  for (const relation of relations) {
    if (
      relation?.["type-id"] !== wikidataRelationship[kind] ||
      relation["target-type"] !== "url" ||
      relation.direction !== "forward" ||
      relation.ended !== false
    )
      continue;
    const resource = relation.url?.resource;
    const prefix = "https://www.wikidata.org/wiki/";
    if (typeof resource !== "string" || !resource.startsWith(prefix)) return;
    const id = wikidataId.safeParse(resource.slice(prefix.length));
    if (!id.success) return;
    ids.add(id.data);
  }
  if (ids.size === 1) return [...ids][0];
}

const releaseDate = z
  .string()
  .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/);
const group = z.object({
  id: mbid,
  title: text,
  "primary-type": text.nullable(),
  "first-release-date": releaseDate.nullish().catch(null),
});

function discography(value: unknown): ArtistRelease[] | null {
  if (!Array.isArray(value) || value.length > 25) return null;
  const releases = new Map<string, ArtistRelease>();
  let malformed = false;
  for (const row of value) {
    const parsed = group.safeParse(row);
    if (!parsed.success) {
      malformed = true;
      continue;
    }
    const {
      id,
      title,
      "primary-type": type,
      "first-release-date": date,
    } = parsed.data;
    if (type !== "Album" && type !== "EP" && type !== "Single") continue;
    if (!releases.has(id))
      releases.set(id, { id, title, type, firstReleaseDate: date ?? null });
  }
  if (malformed && !releases.size) return null;
  return [...releases.values()].sort(
    (a, b) =>
      (b.firstReleaseDate ?? "").localeCompare(a.firstReleaseDate ?? "") ||
      a.id.localeCompare(b.id),
  );
}

function optional(value: unknown) {
  return text.safeParse(value).data ?? null;
}

function normalize(kind: MusicKind, data: unknown, detail = false): MusicItem {
  const raw = entity.parse(data);
  const artist = kind === "artist";
  const linked = detail && linkedItem(kind, raw.relations);
  const credits = z
    .array(z.object({ name: text, joinphrase: z.string().max(100).optional() }))
    .max(100)
    .safeParse(raw["artist-credit"]).data;
  return {
    ...(linked ? { wikidataId: linked } : {}),
    ...(artist && detail
      ? {
          area: area.safeParse(raw.area).data?.name ?? null,
          beginArea: area.safeParse(raw["begin-area"]).data?.name ?? null,
          sortName: optional(raw["sort-name"]),
          discography: discography(raw["release-groups"]),
        }
      : {}),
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
      : (releaseDate.safeParse(raw["first-release-date"]).data ?? null),
    artistCredit: artist
      ? null
      : optional(
          credits
            ?.map(({ name, joinphrase }) => name + (joinphrase ?? ""))
            .join(""),
        ),
  };
}

const groupCandidateLimit = 100;
const compactWord = /^[a-zA-Z]{6,16}$/;
const releaseCount = z.object({ count: z.number().int().nonnegative() });

// Only generated words can introduce extra clauses. Never interpret user syntax.
function searchQuery(kind: MusicKind, q: string) {
  const phrase = '"' + q.replace(/["\\]/g, "\\$&") + '"';
  if (kind === "artist") return "artist:" + phrase;
  const terms = ["releasegroup:" + phrase];
  if (compactWord.test(q)) {
    for (let i = 2; i <= q.length - 2; i++) {
      terms.push('releasegroup:"' + q.slice(0, i) + " " + q.slice(i) + '"');
    }
  }
  return terms.join(" OR ");
}

function compact(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\s+/gu, "");
}

function rankGroups(rows: unknown[], q: string) {
  const key = compact(q);
  return rows
    .map((row) => {
      const item = normalize("release-group", row);
      const exact = compact(item.name) === key;
      const album = item.type === "Album";
      // Edition count only distinguishes otherwise exact album matches.
      const editions =
        exact && album ? (releaseCount.safeParse(row).data?.count ?? 0) : 0;
      return { item, exact, editions, album };
    })
    .filter(
      ({ item, exact }) =>
        !compactWord.test(q) ||
        exact ||
        item.name.toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        Number(b.album) - Number(a.album) ||
        b.editions - a.editions,
    )
    .map(({ item }) => item);
}

// Retain local coalescing; each actual request and retry obtains a shared
// upstream permit when configured. Never retry an uncertain Redis admission.
export function createMusicBrainz(
  fetcher: typeof fetch = (...args) => fetch(...args),
  now = () => performance.now(),
  shared: () => ProviderGate | undefined = providerGate,
) {
  let nextStart = -Infinity;
  let pausedUntil = -Infinity;
  const cache = new Map<string, { until: number; items: MusicItem[] }>();
  const active = new Map<string, Promise<MusicItem[]>>();

  async function fetchJson(
    url: URL,
    lookup: boolean,
    retry = true,
  ): Promise<unknown> {
    // The local slot stays reserved across both lookups and any retry.
    const waitForPause = pausedUntil - now();
    if (waitForPause > 0)
      throw new MusicBrainzError("unavailable", retrySeconds(waitForPause));
    while (now() < nextStart)
      await new Promise((resolve) =>
        setTimeout(resolve, Math.ceil(nextStart - now())),
      );
    let lease: Awaited<ReturnType<ProviderGate["music"]>> | undefined;
    try {
      lease = await shared()?.music("musicbrainz");
    } catch (error) {
      if (error instanceof ProviderAdmissionError)
        throw new MusicBrainzError(error.reason, error.retryAfter);
      throw error;
    }
    nextStart = now() + 1000;
    let retryIn: number | undefined;
    let pause = 0;
    try {
      let response: Response | undefined;
      try {
        response = await fetcher(url, {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          headers: {
            Accept: "application/json",
            "User-Agent":
              "Nerdo/0.1.0 (https://github.com/arpitgupta231/Nerdo)",
          },
        });
      } catch {
        if (!retry) throw new MusicBrainzError("unavailable");
        retryIn = 1100;
      }
      if (response?.ok) {
        try {
          return await response.json();
        } catch (error) {
          throw new MusicBrainzError(
            error instanceof SyntaxError ? "invalid" : "unavailable",
          );
        }
      }
      if (response) {
        await response.body?.cancel().catch(() => {});
        const hint = response.headers.get("retry-after");
        if (response.status === 429 || response.status === 403 || hint) {
          const minimum = response.status === 503 ? 1000 : 60_000;
          pause = retryDelay(hint, minimum);
          pausedUntil = now() + pause;
        } else if (response.status === 503) {
          pause = 5000;
          pausedUntil = now() + pause;
        }
        if (retry && [502, 504].includes(response.status) && !hint)
          retryIn = 1100;
        else if (
          retry &&
          response.status === 503 &&
          hint &&
          /^[1-5]$/.test(hint)
        )
          retryIn = Number(hint) * 1000 + 200;
        else if (lookup && response.status === 404)
          throw new MusicBrainzError("missing");
        else
          throw new MusicBrainzError(
            response.status === 429 ||
              response.status === 403 ||
              response.status >= 500
              ? "unavailable"
              : "invalid",
            pause ? retrySeconds(pause) : undefined,
          );
      }
    } finally {
      await lease?.release(pause);
    }
    // Release the completed upstream request before waiting for another permit.
    // Every retry gets a fresh atomic admission, including after gateways fail.
    if (retryIn !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, retryIn));
      return fetchJson(url, lookup, false);
    }
    throw new MusicBrainzError("unavailable");
  }
  async function load(
    url: URL,
    kind: MusicKind,
    lookup?: string,
    query?: string,
  ): Promise<MusicItem[]> {
    const payload = await fetchJson(url, !!lookup);
    try {
      if (lookup) {
        // MusicBrainz may resolve a merged MBID to its canonical replacement.
        const item = normalize(kind, payload, true);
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
            .max(kind === "artist" ? 20 : groupCandidateLimit),
        })
        .parse(payload);
      const rows = Object.values(batch)[0];
      const items =
        kind === "release-group" && query
          ? rankGroups(rows, query)
          : rows.map((row) => normalize(kind, row));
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

  async function read(
    url: URL,
    kind: MusicKind,
    onLocalHit?: () => void,
    lookup?: string,
    query?: string,
  ) {
    const key = createHash("sha256").update(url.href).digest("hex");
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      if (hit.until > now()) {
        cache.set(key, hit);
        // A previous fetch must not start a new retention window elsewhere.
        onLocalHit?.();
        return hit.items;
      }
    }
    const pending = active.get(key);
    if (pending) return pending;
    const start = now();
    if (start < pausedUntil)
      throw new MusicBrainzError(
        "unavailable",
        retrySeconds(pausedUntil - start),
      );
    if ((start < nextStart && !lookup) || active.size >= 1)
      throw new MusicBrainzError("busy", 1);

    const result = load(url, kind, lookup, query);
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
    search(kind: MusicKind, q: string, limit: number, onLocalHit?: () => void) {
      const url = new URL("https://musicbrainz.org/ws/2/" + kind);
      // Plain text: do not expose the provider's query language.
      url.search = new URLSearchParams({
        fmt: "json",
        query: searchQuery(kind, q),
        limit: String(kind === "artist" ? limit : groupCandidateLimit),
      }).toString();
      return read(url, kind, onLocalHit, undefined, q).then((items) =>
        items.slice(0, limit),
      );
    },
    async lookup(kind: MusicKind, id: string, onLocalHit?: () => void) {
      const url = new URL("https://musicbrainz.org/ws/2/" + kind + "/" + id);
      url.searchParams.set("fmt", "json");
      url.searchParams.set(
        "inc",
        kind === "artist"
          ? "release-groups+url-rels"
          : "artist-credits+releases+url-rels",
      );
      const [result] = await read(url, kind, onLocalHit, id);
      return result;
    },
  };
}

export const musicBrainz = createMusicBrainz();
