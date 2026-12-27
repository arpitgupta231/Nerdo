"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { ArtistLoading, AlbumLoading, coverWidth } from "./catalog-loading";
import { Remote } from "./remote";
import { Discography } from "./discography";
import { LinkedDescription } from "./linked-description";
import { Disc3, Mic2 } from "lucide-react";
import { mbid, type MusicItem, type MusicKind } from "@/modules/music-contract";
import { Button } from "@/components/ui/button";

function Cover({ item }: { item: MusicItem }) {
  const [attempt, setAttempt] = useState(0);
  const release = mbid.safeParse(item.edition?.id).data;
  const group = mbid.safeParse(item.id).data;
  const sources = [
    ...(release ? ["release/" + release] : []),
    ...(group ? ["release-group/" + group] : []),
  ];
  const source = sources[attempt];
  return (
    <figure className={coverWidth}>
      <div className="grid aspect-square place-items-center overflow-hidden rounded-xl border-2 bg-foreground/5">
        {source ? (
          <Image
            key={source}
            unoptimized
            width={250}
            height={250}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-contain"
            alt={item.name + " cover"}
            src={"https://coverartarchive.org/" + source + "/front-250"}
            onError={() => setAttempt(attempt + 1)}
          />
        ) : (
          <div className="text-center text-sm">
            <Disc3 className="mx-auto mb-1 size-7" aria-hidden />
            Cover unavailable
          </div>
        )}
      </div>
      {source && (
        <figcaption className="mt-2 text-xs text-muted-foreground">
          {source.startsWith("release-group/")
            ? "Release group artwork"
            : "Edition artwork"}{" "}
          · Cover Art Archive
        </figcaption>
      )}
    </figure>
  );
}
function duration(ms: number) {
  const seconds = Math.round(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
export function MusicDetailPage({ kind, id }: { kind: MusicKind; id: string }) {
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
        <MusicDetails
          item={item}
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
              Write a post
            </Link>
          }
        />
      )}
    </Remote>
  );
}

function Description({ item }: { item: MusicItem }) {
  return item.wikidataId ? (
    <LinkedDescription
      key={item.kind + item.id + item.wikidataId}
      kind={item.kind}
      id={item.id}
      qid={item.wikidataId}
    />
  ) : null;
}

function Artist({ item, action }: { item: MusicItem; action?: ReactNode }) {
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
    <section className="space-y-4 wrap-anywhere">
      <header className="flex items-center gap-4">
        <div className="grid size-12 shrink-0 place-items-center rounded-full border-2 bg-primary shadow-[4px_4px_0_var(--foreground)] sm:size-16">
          <Mic2 aria-hidden className="size-1/2" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold tracking-widest uppercase">Artist</p>
          <h1 className="mt-1 text-3xl sm:text-5xl">{item.name}</h1>
          {item.disambiguation && (
            <p className="mt-1 text-base">{item.disambiguation}</p>
          )}
          {action}
        </div>
      </header>
      <Description item={item} />
      {facts.length ? (
        <dl className="grid gap-x-5 gap-y-3 rounded-2xl border-2 bg-white p-4 shadow-[4px_4px_0_var(--foreground)] sm:grid-cols-2 sm:p-5">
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
      <Discography releases={item.discography ?? null} />
    </section>
  );
}

export function MusicDetails({
  item,
  retry,
  action,
}: {
  item: MusicItem;
  retry: () => void;
  action?: ReactNode;
}) {
  const edition = item.edition;
  if (item.kind === "artist") return <Artist item={item} action={action} />;
  return (
    <section aria-label={item.name + " details"} className="wrap-anywhere">
      <header className="flex items-start gap-3 sm:gap-5">
        <Cover item={item} />
        <div className="min-w-0 grow">
          <h1 className="text-2xl sm:text-4xl">{item.name}</h1>
          <p className="mt-1 text-base sm:text-lg font-bold">
            {item.artistCredit ?? "Artist unknown"}
          </p>
          <p className="text-sm text-muted-foreground">
            {[
              item.type,
              item.firstReleaseDate &&
                "First released " + item.firstReleaseDate,
              item.disambiguation,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {action}
        </div>
      </header>
      <Description item={item} />
      <div>
        <h2 className="mt-3 text-lg font-bold tracking-tight">
          Representative edition
        </h2>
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
                  className="mt-3 rounded-2xl border-2 bg-white p-3 shadow-[4px_4px_0_var(--foreground)] sm:p-4"
                >
                  <h3 className="border-b-2 pb-2 font-display text-xl font-bold">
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
                        className="grid grid-cols-[2rem_1fr_auto] gap-2 py-2 text-sm tabular-nums"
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
