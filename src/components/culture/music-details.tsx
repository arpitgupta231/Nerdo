"use client";
import Image from "next/image";
import { useState } from "react";
import { Disc3 } from "lucide-react";
import { mbid, type MusicItem } from "@/modules/music-contract";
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
    <figure className="w-40 max-w-full shrink-0 sm:w-48">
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
            <Disc3 className="mx-auto mb-2 size-10" aria-hidden />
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
export function MusicDetails({
  item,
  retry,
}: {
  item: MusicItem;
  retry: () => void;
}) {
  const edition = item.edition;
  if (item.kind === "artist")
    return (
      <div className="space-y-1 pt-3 pb-5 pl-13 wrap-anywhere">
        <h3 className="text-xl font-bold">{item.name}</h3>
        <p>
          {[item.type, item.country, item.disambiguation]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="text-sm text-muted-foreground">Source · MusicBrainz</p>
      </div>
    );
  return (
    <section
      aria-label={item.name + " details"}
      className="mt-3 mb-6 flex flex-col gap-6 rounded-2xl border-2 bg-white p-4 wrap-anywhere sm:flex-row sm:p-6"
    >
      <Cover item={item} />
      <div className="min-w-0 grow">
        <h3 className="font-display text-3xl font-bold tracking-tight">
          {item.name}
        </h3>
        <p className="mt-1 font-bold">
          {item.artistCredit ?? "Artist unknown"}
        </p>
        <p className="text-sm text-muted-foreground">
          {[
            item.type,
            item.firstReleaseDate && "First released " + item.firstReleaseDate,
            item.disambiguation,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <h4 className="mt-6 text-sm font-bold tracking-wide uppercase">
          Representative edition
        </h4>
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
                <div key={m.position} className="mt-5">
                  <h5 className="border-b-2 pb-2 font-bold">
                    {[
                      edition.media.length > 1
                        ? "Medium " + m.position
                        : "Tracklist",
                      m.format,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </h5>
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
