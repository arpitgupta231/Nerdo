"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";
import { AlbumRatingPanel } from "./album-rating";
import { ArrowUpRight, Mic2, PenLine } from "lucide-react";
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
import { RelatedPosts } from "./related-posts";
import { GeniusLink } from "./genius-link";
import { ArtistIntroduction } from "./wikipedia-intro";

export function ITunesDetailPage({
  kind,
  id,
  search,
  genius = false,
}: {
  kind: ITunesKind;
  id: string;
  search?: MusicSearch;
  genius?: boolean;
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
        <ITunesContent
          key={item.kind + item.id}
          item={item}
          search={search}
          genius={genius}
        />
      )}
    </Remote>
  );
}

function ITunesContent({
  item,
  search,
  genius,
}: {
  item: ITunesDetail;
  search?: MusicSearch;
  genius: boolean;
}) {
  const metadata = useCatalogMetadata(item);
  // Keep legacy MusicBrainz discussions visible only when the exact store
  // identity independently maps to a verified MusicBrainz record.
  const match =
    metadata?.music?.kind === item.kind ? metadata.music : undefined;
  return (
    <section className="space-y-8 wrap-anywhere sm:space-y-5">
      <ITunesHeader
        item={item}
        search={search}
        metadata={metadata}
        genius={genius}
      />
      {item.kind === "artist" ? (
        <section className="border-t border-foreground/20 pt-7 sm:pt-5">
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
      <RelatedPosts
        kind={item.kind === "artist" ? "itunes-artist" : "itunes-album"}
        id={item.id}
      />
      {match && (
        <RelatedPosts
          kind={match.kind}
          id={match.mbid}
          label={
            item.kind === "artist"
              ? "MusicBrainz artist posts"
              : "Release group posts"
          }
        />
      )}
    </section>
  );
}

function ITunesHeader({
  item,
  search,
  metadata,
  genius,
}: {
  item: ITunesDetail;
  search?: MusicSearch;
  metadata: CatalogMetadata | null;
  genius: boolean;
}) {
  return (
    <header className="@container border-t border-foreground/20 pt-6 sm:pt-4">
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
          <AlbumCover key={item.id} name={item.name} sources={[]} />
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
      {item.kind === "artist" ? (
        <ArtistIntroduction id={item.id} fallback={metadata} />
      ) : (
        <WikidataDescription result={metadata} />
      )}
      {item.kind === "artist" && (
        <GeniusLink
          id={item.id}
          enabled={genius}
          fallback={metadata?.geniusLink}
        />
      )}
      <MusicActions item={item} />
    </header>
  );
}

export function MusicActions({ item }: { item: ITunesDetail }) {
  return (
    <>
      {item.kind === "album" && (
        <AlbumRatingPanel source={{ provider: "itunes", id: item.id }} />
      )}
      <Link
        prefetch={false}
        className={quietInk + " mt-1"}
        href={"/feed?kind=itunes-" + item.kind + "&id=" + item.id}
      >
        <PenLine size={16} aria-hidden /> Tag a post
      </Link>
    </>
  );
}

function TrackCredit({ credit }: { credit: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);

  useLayoutEffect(() => {
    const container = line.current;
    const content = text.current;
    if (!container || !content) return;
    // Font loading can change the text width without resizing the track row.
    const measure = () =>
      setClipped(
        content.getBoundingClientRect().width >
          container.getBoundingClientRect().width,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, [credit]);

  return (
    <span className="relative block font-normal text-muted-foreground">
      <span
        ref={line}
        aria-hidden={clipped || undefined}
        className="block overflow-hidden whitespace-nowrap"
        style={
          clipped
            ? {
                maskImage:
                  "linear-gradient(to right, black calc(100% - 2rem), transparent)",
              }
            : undefined
        }
      >
        <span ref={text} className="block w-max">
          {credit}
        </span>
      </span>
      {clipped && (
        <Popover.Root>
          <Popover.Trigger
            type="button"
            aria-label={"Show full credit for " + credit}
            className="absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 cursor-pointer rounded-sm"
          />
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={2}
              collisionPadding={12}
              aria-label="Track performers"
              className="z-50 max-h-[var(--radix-popover-content-available-height)] w-max max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-xl border border-foreground/20 bg-surface p-4 text-sm leading-relaxed wrap-anywhere shadow-lg"
            >
              {credit}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </span>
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
    <section className="border-t border-foreground/20 pt-6 sm:pt-4">
      <h2 className="pb-2 text-2xl">Tracklist</h2>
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
                className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 px-2 py-4 text-sm tabular-nums hover:bg-foreground/5 sm:py-3"
              >
                {song.disc !== item.songs[index - 1]?.disc && multipleDiscs && (
                  <h3 className="col-span-full font-display text-lg font-bold">
                    {song.disc === null ? "Disc unknown" : "Disc " + song.disc}
                  </h3>
                )}
                <span className="text-muted-foreground">
                  {song.number ?? "—"}
                </span>
                <span className="min-w-0 font-semibold wrap-anywhere">
                  {song.name}
                  {song.artistCredit &&
                    song.artistCredit !== item.artistCredit && (
                      <TrackCredit credit={song.artistCredit} />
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
