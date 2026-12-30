"use client";
import Link from "next/link";
import type { MusicItem, MusicKind } from "@/modules/music-contract";
import { MusicRowsLoading, OpeningDetails } from "./catalog-loading";
import { Remote } from "./remote";
import { Disc3, Mic2, ChevronRight } from "lucide-react";
export function MusicBrainzResults({
  kind,
  q,
}: {
  kind: MusicKind;
  q: string;
}) {
  const artist = kind === "artist";
  const Icon = artist ? Mic2 : Disc3;
  if (q.length < 2)
    return (
      <p role="status" className="py-10 text-center">
        Enter at least two characters to search by{" "}
        {artist ? "artist name" : "album title"}.
      </p>
    );
  return (
    <Remote<{ items: MusicItem[] }>
      loading={<MusicRowsLoading artist={artist} />}
      path={"music/catalog?" + new URLSearchParams({ kind, q })}
    >
      {({ items }) =>
        items.length === 0 ? (
          <p role="status">No matches. Try another spelling.</p>
        ) : (
          <ul className="divide-y divide-foreground/20">
            {items.map((item) => {
              return (
                <li key={item.id}>
                  <Link
                    prefetch={false}
                    href={
                      "/catalog/music/" +
                      (artist ? "artist" : "album") +
                      "/" +
                      item.id +
                      "?" +
                      new URLSearchParams({ q })
                    }
                    className="relative flex w-full cursor-pointer items-center gap-4 rounded-lg py-5 text-left sm:py-4 hover:bg-foreground/5 focus-visible:outline-2"
                  >
                    <Icon
                      aria-hidden
                      className="size-9 shrink-0 rounded-full bg-primary p-2 text-primary-foreground"
                    />
                    <span className="min-w-0 grow wrap-anywhere">
                      <strong className="block font-display text-xl">
                        {item.name}
                      </strong>
                      {[
                        item.artistCredit,
                        item.firstReleaseDate?.slice(0, 4),
                        item.country,
                        item.type,
                        item.disambiguation,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <OpeningDetails />
                    <ChevronRight aria-hidden className="shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )
      }
    </Remote>
  );
}
