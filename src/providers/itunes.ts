import "server-only";
import { z } from "zod";
import type {
  ITunesAlbum,
  ITunesArtist,
  ITunesDetail,
  ITunesItem,
  ITunesKind,
  ITunesSong,
} from "@/modules/itunes-contract";

export class ITunesError extends Error {
  constructor(
    readonly reason: "missing" | "invalid" | "limited" | "unavailable",
  ) {
    super(reason);
  }
}

const positive = z.number().int().positive();
const id = positive.transform(String);
const text = z.string().trim().min(1).max(2000);
const optionalText = text.nullable().catch(null);
const date = z.iso.datetime().transform((s) => s.slice(0, 10));
const results = z
  .object({
    resultCount: z.number().int().nonnegative(),
    results: z.array(z.unknown()).max(201),
  })
  .refine((body) => body.resultCount === body.results.length);

function storeLink(value: unknown, kind: ITunesKind, id: string) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  const path = /^\/us\/(artist|album)\/[^/]+\/([1-9]\d*)$/.exec(url.pathname);
  if (
    url.origin !== "https://music.apple.com" ||
    url.username ||
    url.password ||
    path?.[1] !== kind ||
    path[2] !== id
  )
    return null;
  return url.origin + url.pathname;
}

// Only map fields used by the read-only views. Artwork and preview URLs stay out.
const artist = z
  .object({
    wrapperType: z.literal("artist"),
    artistId: id,
    artistName: text,
    primaryGenreName: optionalText,
    artistLinkUrl: z.unknown().optional(),
  })
  .transform((row): ITunesArtist => ({
    provider: "itunes",
    kind: "artist",
    id: row.artistId,
    name: row.artistName,
    genre: row.primaryGenreName,
    storeUrl: storeLink(row.artistLinkUrl, "artist", row.artistId),
  }));

const album = z
  .object({
    wrapperType: z.literal("collection"),
    collectionType: z.literal("Album"),
    collectionId: id,
    collectionName: text,
    artistId: id.nullable().catch(null),
    artistName: optionalText,
    primaryGenreName: optionalText,
    collectionViewUrl: z.unknown().optional(),
    releaseDate: date.nullable().catch(null),
    trackCount: positive.nullable().catch(null),
    collectionExplicitness: z
      .enum(["explicit", "cleaned", "notExplicit"])
      .nullable()
      .catch(null),
  })
  .transform((row): ITunesAlbum => ({
    provider: "itunes",
    kind: "album",
    id: row.collectionId,
    name: row.collectionName,
    genre: row.primaryGenreName,
    storeUrl: storeLink(row.collectionViewUrl, "album", row.collectionId),
    artistId: row.artistId,
    artistCredit: row.artistName,
    releaseDate: row.releaseDate,
    trackCount: row.trackCount,
    advisory: row.collectionExplicitness,
  }));

const song = z.object({
  wrapperType: z.literal("track"),
  kind: z.literal("song"),
  collectionId: id,
  trackId: id,
  trackName: text,
  artistName: optionalText,
  discNumber: positive.nullable().catch(null),
  trackNumber: positive.nullable().catch(null),
  trackTimeMillis: positive.nullable().catch(null),
});

function songsFor(id: string) {
  return song
    .refine((row) => row.collectionId === id)
    .transform((row): ITunesSong => ({
      id: row.trackId,
      name: row.trackName,
      artistCredit: row.artistName,
      disc: row.discNumber,
      number: row.trackNumber,
      durationMs: row.trackTimeMillis,
    }));
}

function distinct<T extends { id: string }>(
  rows: unknown[],
  schema: z.ZodType<T>,
  include: (item: T) => boolean = () => true,
) {
  const items = new Map<string, T>();
  for (const row of rows) {
    const item = schema.safeParse(row).data;
    if (item && include(item) && !items.has(item.id)) items.set(item.id, item);
  }
  return [...items.values()];
}

function detail(
  kind: ITunesKind,
  id: string,
  [parent, ...rows]: unknown[],
): ITunesDetail {
  if (parent === undefined) throw new ITunesError("missing");
  const item = (kind === "artist" ? artist : album).safeParse(parent).data;
  if (!item || item.id !== id) throw new ITunesError("invalid");
  if (item.kind === "artist") {
    const releases = distinct(rows, album, (a) => a.artistId === id).slice(
      0,
      25,
    );
    return { ...item, releases };
  }
  const songs = distinct(rows, songsFor(id)).sort(
    (a, b) =>
      (a.disc ?? 1) - (b.disc ?? 1) ||
      (a.number ?? Infinity) - (b.number ?? Infinity),
  );
  return { ...item, songs };
}

function cooldown(value: string | null) {
  const delay =
    value && /^\d+$/.test(value)
      ? Number(value) * 1000
      : Date.parse(value ?? "") - Date.now();
  return Math.max(60_000, delay || 0);
}

// One process, one request at a time, no retries or response cache.
export function createITunes(
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  let active = false;
  let nextStart = 0;
  let pausedUntil = 0;

  async function read(
    path: "search" | "lookup",
    params: Record<string, string>,
  ) {
    if (active || Date.now() < pausedUntil) throw new ITunesError("limited");
    active = true;
    try {
      const wait = nextStart - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const url = new URL("https://itunes.apple.com/" + path);
      url.search = new URLSearchParams({ ...params, country: "US" }).toString();
      nextStart = Date.now() + 3500;
      const response = await fetcher(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
      const retry = response.headers.get("retry-after");
      if (
        response.status === 429 ||
        response.status === 403 ||
        retry !== null
      ) {
        pausedUntil = Date.now() + cooldown(retry);
        await response.body?.cancel();
        throw new ITunesError("limited");
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new ITunesError(
          path === "lookup" && response.status === 404
            ? "missing"
            : "unavailable",
        );
      }
      const body = results.safeParse(await response.json());
      if (!body.success) throw new ITunesError("invalid");
      return body.data.results;
    } catch (error) {
      if (error instanceof ITunesError) throw error;
      throw new ITunesError(
        error instanceof SyntaxError ? "invalid" : "unavailable",
      );
    } finally {
      active = false;
    }
  }
  return {
    async search(
      kind: ITunesKind,
      q: string,
      limit: number,
    ): Promise<ITunesItem[]> {
      const rows = await read("search", {
        term: q,
        media: "music",
        entity: kind === "artist" ? "musicArtist" : "album",
        limit: String(limit),
      });
      const items =
        kind === "artist" ? distinct(rows, artist) : distinct(rows, album);
      if (rows.length && !items.length) throw new ITunesError("invalid");
      return items.slice(0, limit);
    },
    async lookup(kind: ITunesKind, id: string) {
      const rows = await read("lookup", {
        id,
        entity: kind === "artist" ? "album" : "song",
        limit: kind === "artist" ? "25" : "200",
      });
      return detail(kind, id, rows);
    },
  };
}

export const itunes = createITunes();
