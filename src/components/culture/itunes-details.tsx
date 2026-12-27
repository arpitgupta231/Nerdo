"use client";
import Link from "next/link";
import { ArrowUpRight, Mic2 } from "lucide-react";
import type { ITunesDetail, ITunesKind } from "@/modules/itunes-contract";
import { quietInk } from "@/components/ui/editorial-styles";
import { Remote } from "./remote";
import { AlbumLoading, ArtistLoading } from "./catalog-loading";
import {
  MusicRows,
  itunesHref,
  albumFacts,
  type MusicSearch,
} from "./music-results";
import { duration } from "./duration";
import { useCatalogMetadata, WikidataDescription } from "./catalog-description";
import { AlbumCover } from "./album-cover";
import { permittedCover } from "@/modules/album-cover";
import { storeCovers } from "@/providers/cover-art-archive";

export function ITunesDetailPage({
  kind,
  id,
  search,
}: {
  kind: ITunesKind;
  id: string;
  search?: MusicSearch;
}) {
  const artist = kind === "artist";
  const label = artist ? "Artist" : "Album";
  return (
    <Remote<{ item: ITunesDetail }>
      path={"music/itunes?" + new URLSearchParams({ kind, id })}
      loading={artist ? <ArtistLoading /> : <AlbumLoading />}
      missing={
        <div role="status" className="space-y-3">
          <h1 className="text-4xl">{label} not found</h1>
          <p>This entry is unavailable in the US iTunes catalogue.</p>
        </div>
      }
    >
      {({ item }) => (
        <section className="space-y-5 wrap-anywhere">
          <ITunesHeader key={item.kind + item.id} item={item} search={search} />
          {item.kind === "artist" ? (
            <section className="border-t-2 pt-5">
              <h2 className="text-3xl">Selected releases</h2>
              {item.releases.length ? (
                <>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Albums, EPs and singles credited to this artist in the US
                    store. Some collaborations and editions may be missing.
                  </p>
                  <MusicRows items={item.releases} search={search} />
                </>
              ) : (
                <p role="status" className="mt-2">
                  No releases available for this artist.
                </p>
              )}
            </section>
          ) : (
            <Tracklist item={item} />
          )}
        </section>
      )}
    </Remote>
  );
}

function ITunesHeader({
  item,
  search,
}: {
  item: ITunesDetail;
  search?: MusicSearch;
}) {
  const metadata = useCatalogMetadata(item);
  const cover =
    item.kind === "album" &&
    metadata?.cover?.collectionId === item.id &&
    metadata.cover.itemId === metadata.itemId
      ? permittedCover(metadata.cover)
      : null;
  return (
    <header className="@container border-t-2 pt-4">
      <div className="flex flex-col items-start gap-4 @min-[20rem]:flex-row @min-[20rem]:items-center sm:gap-7">
        {item.kind === "artist" ? (
          <div className="grid size-24 shrink-0 place-items-center rounded-full border-2 bg-primary shadow-[4px_4px_0_var(--foreground)] sm:size-36">
            <Mic2 aria-hidden className="size-1/2" />
          </div>
        ) : (
          <AlbumCover
            key={item.id}
            name={item.name}
            sources={storeCovers(cover)}
          />
        )}
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p className="text-xs font-extrabold tracking-[0.16em] uppercase">
            {item.kind === "artist" ? "Artist" : "Album"} · iTunes (US)
          </p>
          <h1 className="mt-2 text-4xl sm:text-6xl">{item.name}</h1>
          {item.kind === "album" && (
            <p className="mt-1 font-bold">
              {item.artistId && item.artistCredit ? (
                <Link
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                  prefetch={false}
                  href={itunesHref("artist", item.artistId, search)}
                >
                  {item.artistCredit}
                </Link>
              ) : (
                (item.artistCredit ?? "Artist unknown")
              )}
            </p>
          )}
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            {item.kind === "artist" ? item.genre : albumFacts(item, true)}
          </p>
          {item.storeUrl && (
            <a
              className={quietInk}
              referrerPolicy="no-referrer"
              href={item.storeUrl}
            >
              View on Apple Music <ArrowUpRight aria-hidden size={16} />
            </a>
          )}
        </div>
      </div>
      <WikidataDescription result={metadata} />
      <p className="mt-3 text-sm text-muted-foreground">
        Read-only · Store ID {item.id}
      </p>
    </header>
  );
}

function Tracklist({
  item,
}: {
  item: Extract<ITunesDetail, { kind: "album" }>;
}) {
  const multipleDiscs = item.songs.some(
    (song) => (song.disc ?? 1) > 1 || song.disc !== item.songs[0]?.disc,
  );
  return (
    <section className="rounded-2xl border-2 bg-white p-3 shadow-[4px_4px_0_var(--foreground)] sm:p-4">
      <h2 className="border-b-2 pb-2 text-2xl">Tracklist</h2>
      {!item.songs.length ? (
        <p role="status" className="pt-3">
          No tracklist available for this edition.
        </p>
      ) : (
        <>
          {item.trackCount !== null && item.songs.length < item.trackCount && (
            <p role="status" className="pt-3 text-sm text-muted-foreground">
              Showing {item.songs.length} of {item.trackCount} tracks.
            </p>
          )}
          <ol className="divide-y divide-foreground/15">
            {item.songs.map((song, index) => (
              <li
                key={song.id}
                className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 py-3 text-sm tabular-nums"
              >
                {song.disc !== item.songs[index - 1]?.disc && multipleDiscs && (
                  <h3 className="col-span-full font-display text-lg font-bold">
                    {song.disc === null ? "Disc unknown" : "Disc " + song.disc}
                  </h3>
                )}
                <span className="text-muted-foreground">
                  {song.number ?? "—"}
                </span>
                <span className="font-semibold wrap-anywhere">
                  {song.name}
                  {song.artistCredit &&
                    song.artistCredit !== item.artistCredit && (
                      <span className="block font-normal text-muted-foreground">
                        {song.artistCredit}
                      </span>
                    )}
                </span>
                {song.durationMs !== null && (
                  <span>{duration(song.durationMs)}</span>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
