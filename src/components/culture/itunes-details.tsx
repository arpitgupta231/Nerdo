"use client";
import Link from "next/link";
import { AlbumRatingPanel } from "./album-rating";
import { ArrowUpRight, Mic2 } from "lucide-react";
import type { ITunesDetail, ITunesKind } from "@/modules/itunes-contract";
import { quietInk } from "@/components/ui/editorial-styles";
import { Remote } from "./remote";
import {
  AlbumLoading,
  ArtistLoading,
  detailTitle,
  detailLabel,
  portraitSize,
  musicRow,
} from "./catalog-loading";
import {
  MusicRows,
  itunesHref,
  albumFacts,
  type MusicSearch,
} from "./music-results";
import { duration } from "./duration";
import { useCatalogMetadata, WikidataDescription } from "./catalog-description";
import type { CatalogMetadata } from "@/providers/catalog-wikidata";
import { AlbumCover } from "./album-cover";
import { permittedCover } from "@/modules/album-cover";
import { storeCovers } from "@/providers/cover-art-archive";
import { RelatedPosts } from "./related-posts";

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
      loading={artist ? <ArtistLoading store /> : <AlbumLoading store />}
      missing={
        <div role="status" className="space-y-3">
          <h1 className="text-4xl">{label} not found</h1>
          <p>Try another search in Discover.</p>
        </div>
      }
    >
      {({ item }) => (
        <ITunesContent key={item.kind + item.id} item={item} search={search} />
      )}
    </Remote>
  );
}

function ITunesContent({
  item,
  search,
}: {
  item: ITunesDetail;
  search?: MusicSearch;
}) {
  const metadata = useCatalogMetadata(item);
  // Reuse the same verified identity as the existing Tag a post action.
  // Store IDs and ambiguous or absent matches never become post tags.
  const match =
    metadata?.music?.kind === item.kind ? metadata.music : undefined;
  return (
    <section className="space-y-8 wrap-anywhere sm:space-y-5">
      <ITunesHeader item={item} search={search} metadata={metadata} />
      {item.kind === "artist" ? (
        <section className="border-t-2 pt-7 sm:pt-5">
          <h2 className="text-3xl">Selected releases</h2>
          {item.releases.length ? (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                Albums, EPs and singles credited to this artist in the US store.
                Some collaborations and editions may be missing.
              </p>
              <MusicRows items={item.releases} search={search} discography />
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
      {match && <RelatedPosts kind={match.kind} id={match.mbid} />}
    </section>
  );
}

function ITunesHeader({
  item,
  search,
  metadata,
}: {
  item: ITunesDetail;
  search?: MusicSearch;
  metadata: CatalogMetadata | null;
}) {
  const cover =
    item.kind === "album" &&
    metadata?.cover?.collectionId === item.id &&
    metadata.cover.itemId === metadata.itemId
      ? permittedCover(metadata.cover)
      : null;
  return (
    <header className="@container border-t-2 pt-6 sm:pt-4">
      <div
        className={
          musicRow +
          (item.kind === "artist" ? " @min-[17rem]:items-center" : "")
        }
      >
        {item.kind === "artist" ? (
          <div
            className={
              portraitSize +
              " grid place-items-center rounded-full bg-primary text-primary-foreground"
            }
          >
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
          <p className={detailLabel}>
            {item.kind === "artist" ? "Artist" : "Album"}
          </p>
          <h1 className={detailTitle}>{item.name}</h1>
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
      <MusicActions item={item} music={metadata?.music} />
    </header>
  );
}

export function MusicActions({
  item,
  music,
}: {
  item: ITunesDetail;
  music?: CatalogMetadata["music"];
}) {
  const match = music?.kind === item.kind ? music : undefined;
  return (
    <>
      {item.kind === "album" && (
        <AlbumRatingPanel source={{ provider: "itunes", id: item.id }} />
      )}
      {match ? (
        <Link
          prefetch={false}
          className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4"
          href={"/feed?kind=" + match.kind + "&id=" + match.mbid}
        >
          Tag a post
        </Link>
      ) : (
        <details className="mt-1">
          <summary className="w-fit cursor-pointer py-3 text-sm font-bold">
            Tag a post
          </summary>
          <p className="text-sm text-muted-foreground" role="status">
            {item.kind === "artist"
              ? "This artist can’t be tagged yet."
              : "This album can’t be tagged yet."}
          </p>
        </details>
      )}
    </>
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
    <section className="border-t-2 pt-6 sm:pt-4">
      <h2 className="border-b pb-2 text-2xl">Tracklist</h2>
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
                className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 py-4 text-sm tabular-nums sm:py-3"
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
