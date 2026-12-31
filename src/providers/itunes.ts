import "server-only";
import {
  providerGate,
  ProviderAdmissionError,
  retryDelay,
  retrySeconds,
  type ProviderGate,
} from "@/integrations/music/provider-limit";
import { storeLink } from "@/integrations/music/metadata";
import { albumSearch, rankArtists } from "./itunes-ranking";
import { z } from "zod";
import {
  EditionError,
  type EditionProvider,
  type EditionTrack,
} from "@/modules/edition-contract";
import type {
  ITunesAlbum,
  ITunesArtist,
  ITunesDetail,
  ITunesItem,
  ITunesKind,
} from "@/modules/itunes-contract";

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
    .transform((row): EditionTrack => ({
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
  if (parent === undefined) throw new EditionError("missing");
  const item = (kind === "artist" ? artist : album).safeParse(parent).data;
  if (!item || item.id !== id) throw new EditionError("invalid");
  if (item.kind === "artist") {
    const releases = distinct(rows, album, (a) => a.artistId === id).slice(
      0,
      25,
    );
    return { ...item, releases };
  }
  const songs = distinct(rows, songsFor(id)).sort(
    (a, b) =>
      (a.disc ?? Infinity) - (b.disc ?? Infinity) ||
      (a.number ?? Infinity) - (b.number ?? Infinity),
  );
  return { ...item, songs };
}

type Expansion = {
  lookup: EditionProvider<"itunes">["lookup"];
  incomplete: () => void;
};

// Local coalescing and spacing still apply. Each actual upstream fetch also
// acquires the shared budget when configured; no automatic retries.
export function createITunes(
  fetcher: typeof fetch = (...args) => fetch(...args),
  shared: () => ProviderGate | undefined = providerGate,
) {
  let active = false;
  let nextStart = 0;
  let pausedUntil = 0;

  async function read(
    path: "search" | "lookup",
    params: Record<string, string>,
  ) {
    if (active) throw new EditionError("limited", 4);
    if (Date.now() < pausedUntil)
      throw new EditionError("limited", retrySeconds(pausedUntil - Date.now()));
    active = true;
    let lease: Awaited<ReturnType<ProviderGate["music"]>> | undefined;
    let pause = 0;
    try {
      const wait = nextStart - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const url = new URL("https://itunes.apple.com/" + path);
      url.search = new URLSearchParams({ ...params, country: "US" }).toString();
      lease = await shared()?.music("itunes");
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
        pause = retryDelay(retry, 60_000);
        pausedUntil = Date.now() + pause;
        await response.body?.cancel();
        throw new EditionError("limited", retrySeconds(pause));
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new EditionError(
          path === "lookup" && response.status === 404
            ? "missing"
            : "unavailable",
        );
      }
      const body = results.safeParse(await response.json());
      if (!body.success) throw new EditionError("invalid");
      return body.data.results;
    } catch (error) {
      if (error instanceof ProviderAdmissionError)
        throw new EditionError(
          error.reason === "busy" ? "limited" : "unavailable",
          error.retryAfter,
        );
      if (error instanceof EditionError) throw error;
      throw new EditionError(
        error instanceof SyntaxError ? "invalid" : "unavailable",
      );
    } finally {
      await lease?.release(pause);
      active = false;
    }
  }
  async function lookup(kind: ITunesKind, id: string) {
    const rows = await read("lookup", {
      id,
      entity: kind === "artist" ? "album" : "song",
      limit: kind === "artist" ? "25" : "200",
    });
    return detail(kind, id, rows);
  }

  return {
    lookup,
    // A tag needs an exact catalogue identity, not an entire tracklist or
    // artist discography. Keep this on the same provider admission gate.
    async verify(kind: ITunesKind, id: string): Promise<ITunesItem> {
      const [parent] = await read("lookup", { id });
      if (parent === undefined) throw new EditionError("missing");
      const item = (kind === "artist" ? artist : album).safeParse(parent).data;
      if (!item || item.id !== id) throw new EditionError("invalid");
      return item;
    },
    async search(
      kind: ITunesKind,
      q: string,
      limit: number,
      expansion?: Expansion,
    ): Promise<ITunesItem[]> {
      const rows = await read("search", {
        term: q,
        media: "music",
        entity: kind === "artist" ? "musicArtist" : "album",
        limit: kind === "artist" ? "20" : "50",
      });
      if (kind === "artist") {
        const items = distinct(rows, artist);
        if (rows.length && !items.length) throw new EditionError("invalid");
        return rankArtists(items, q).slice(0, limit);
      }
      const items = distinct(rows, album);
      if (rows.length && !items.length) throw new EditionError("invalid");
      const search = albumSearch(q);
      const id = search.expansion(items);
      if (id) {
        try {
          const parent = await (expansion?.lookup ?? lookup)("artist", id);
          if (parent.kind === "artist" && !parent.releases.length)
            expansion?.incomplete();
          if (parent.kind === "artist" && search.accepts(parent.name)) {
            const seen = new Set(items.map((item) => item.id));
            for (const release of parent.releases) {
              if (!seen.has(release.id) && search.relevant(release))
                items.push(release);
            }
          }
        } catch (error) {
          // Optional expansion must not discard a successful search.
          if (!(error instanceof EditionError)) throw error;
          expansion?.incomplete();
        }
      }
      return search.rank(items).slice(0, limit);
    },
  };
}

export const itunes = createITunes();
