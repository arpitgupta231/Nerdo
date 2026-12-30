"use client";
import Link from "next/link";
import { AlbumRatingPanel } from "./album-rating";
import { AlbumCover } from "./album-cover";
import { historicalCovers } from "@/providers/cover-art-archive";
import type { ReactNode } from "react";
import {
  ArtistLoading,
  AlbumLoading,
  artistFacts,
  musicRow,
  detailTitle,
  detailLabel,
} from "./catalog-loading";
import { Remote } from "./remote";
import { duration } from "./duration";
import { Discography } from "./discography";
import { LinkedDescription } from "./linked-description";
import type { MusicItem, MusicKind } from "@/modules/music-contract";
import { Button } from "@/components/ui/button";
import { RelatedPosts } from "./related-posts";

type ArtistContext = { search?: string; release?: string };
export function MusicDetailPage({
  kind,
  id,
  search,
  release,
}: { kind: MusicKind; id: string } & ArtistContext) {
  const label = kind === "artist" ? "Artist" : "Album";
  return (
    <Remote<{ item: MusicItem }>
      path={"music/catalog?" + new URLSearchParams({ kind, id })}
      loading={kind === "artist" ? <ArtistLoading /> : <AlbumLoading />}
      missing={
        <div role="status" className="space-y-3">
          <h1 className="text-4xl">{label} not found</h1>
          <p>We couldn’t find this entry. Try another search in Discover.</p>
        </div>
      }
    >
      {({ item }, retry) => (
        <>
          <MusicDetails
            item={item}
            search={search}
            release={release}
            retry={retry}
            action={
              <Link
                prefetch={false}
                className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4"
                href={
                  "/feed?kind=" +
                  (kind === "artist" ? "artist" : "album") +
                  "&id=" +
                  item.id
                }
              >
                Tag a post
              </Link>
            }
          />
          <RelatedPosts
            kind={item.kind === "artist" ? "artist" : "album"}
            id={item.id}
          />
        </>
      )}
    </Remote>
  );
}

function Artist({
  item,
  action,
  search,
  release,
}: { item: MusicItem; action?: ReactNode } & ArtistContext) {
  const country = item.country
    ? new Intl.DisplayNames(["en"], { type: "region" }).of(item.country)
    : null;
  const facts = [
    ["Artist type", item.type],
    ["Country", country],
    ["Area", item.area !== country ? item.area : null],
    [item.type === "Person" ? "Birth area" : "Formation area", item.beginArea],
    ["Sort name", item.sortName !== item.name ? item.sortName : null],
  ].filter(([, value]) => value);
  return (
    <section className="space-y-7 wrap-anywhere sm:space-y-4">
      <LinkedDescription
        key={item.id + item.wikidataId}
        item={item}
        action={action}
      />
      {facts.length ? (
        <dl className={artistFacts}>
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm font-semibold text-muted-foreground">
                {label}
              </dt>
              <dd className="font-display text-xl font-bold tracking-tight">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>No additional artist information is available yet.</p>
      )}
      <p className="text-sm text-muted-foreground">Artist data · MusicBrainz</p>
      <Discography
        releases={item.discography ?? null}
        artist={item.id}
        search={search}
        release={release}
      />
    </section>
  );
}

export function MusicDetails({
  item,
  retry,
  action,
  search,
  release,
}: {
  item: MusicItem;
  retry: () => void;
  action?: ReactNode;
} & ArtistContext) {
  const edition = item.edition;
  if (item.kind === "artist")
    return (
      <Artist item={item} action={action} search={search} release={release} />
    );
  return (
    <section aria-label={item.name + " details"} className="wrap-anywhere">
      <header className="@container border-t-2 pt-6 sm:pt-4">
        <div className={musicRow}>
          <AlbumCover
            key={item.id}
            name={item.name}
            sources={historicalCovers(item.id, item.edition?.id)}
          />
          <div className="min-w-0 grow">
            <p className={detailLabel}>{item.type || "Album"}</p>
            <h1 className={detailTitle}>{item.name}</h1>
            <p className="mt-1 text-base sm:text-lg font-bold">
              {item.artistCredit ?? "Artist unknown"}
            </p>
            <p className="text-sm text-muted-foreground">
              {[
                item.firstReleaseDate &&
                  "First released " + item.firstReleaseDate,
                item.disambiguation,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {action}
          </div>
        </div>
      </header>
      <AlbumRatingPanel source={{ provider: "musicbrainz", id: item.id }} />
      <LinkedDescription key={item.id + item.wikidataId} item={item} />
      <div className="mt-8 border-t-2 pt-6 sm:mt-5 sm:pt-5">
        <h2 className="text-2xl">Representative edition</h2>
        {edition ? (
          <>
            <p className="mt-1">
              {[edition.title, edition.date, edition.country, edition.status]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="text-sm text-muted-foreground">
              Tracks may vary by edition.
            </p>
            {edition.tracklistUnavailable ? (
              <div role="status" className="mt-4 space-y-2">
                <p>Tracklist temporarily unavailable.</p>
                <Button size="sm" variant="outline" onClick={retry}>
                  Retry details
                </Button>
              </div>
            ) : edition.media.length ? (
              edition.media.map((m) => (
                <div
                  key={m.position}
                  className="mt-7 border-t-2 pt-6 sm:mt-5 sm:pt-4"
                >
                  <h3 className="border-b pb-2 font-display text-xl font-bold">
                    {[
                      edition.media.length > 1
                        ? "Medium " + m.position
                        : "Tracklist",
                      m.format,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </h3>
                  <ol className="divide-y divide-foreground/15">
                    {m.tracks.map((t, i) => (
                      <li
                        key={i}
                        className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 py-4 text-sm tabular-nums sm:py-3"
                      >
                        <span className="text-muted-foreground">
                          {t.number}
                        </span>
                        <span className="font-semibold">{t.title}</span>
                        {t.durationMs !== null && (
                          <span>{duration(t.durationMs)}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))
            ) : (
              <p className="mt-4">No tracklist available for this edition.</p>
            )}
          </>
        ) : (
          <p>No edition or tracklist available.</p>
        )}
        <p className="mt-5 text-xs text-muted-foreground">
          Music data · MusicBrainz
        </p>
      </div>
    </section>
  );
}
