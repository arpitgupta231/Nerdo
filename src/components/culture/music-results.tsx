"use client";
import { useState } from "react";
import type { MusicItem, MusicKind } from "@/modules/music-contract";
import { Remote } from "./remote";
import { Disc3, Mic2, ChevronDown } from "lucide-react";
export function MusicResults({ kind, q }: { kind: MusicKind; q: string }) {
  const [selected, select] = useState<string>();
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
      path={"music/catalog?" + new URLSearchParams({ kind, q })}
    >
      {({ items }) =>
        items.length === 0 ? (
          <p role="status">No matches. Try another spelling.</p>
        ) : (
          <ul className="divide-y divide-foreground/20">
            {(artist
              ? items
              : [...items].sort(
                  (a, b) =>
                    Number(b.type === "Album") - Number(a.type === "Album"),
                )
            ).map((item) => {
              const open = selected === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => select(open ? undefined : item.id)}
                    className="flex w-full cursor-pointer items-center gap-4 rounded-lg py-4 text-left hover:bg-foreground/5 focus-visible:outline-2"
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
                    <ChevronDown
                      aria-hidden
                      className={open ? "shrink-0 rotate-180" : "shrink-0"}
                    />
                  </button>
                  {open && (
                    <Remote<{ item: MusicItem }>
                      path={
                        "music/catalog?" +
                        new URLSearchParams({ kind, id: item.id })
                      }
                    >
                      {({ item: d }) => (
                        <div className="space-y-2 pt-3 pb-5 pl-13 wrap-anywhere">
                          <p>
                            {[
                              d.artistCredit,
                              d.firstReleaseDate,
                              d.type,
                              d.country,
                              d.disambiguation,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <a
                            className="font-bold underline underline-offset-4"
                            href={
                              "https://musicbrainz.org/" + kind + "/" + d.id
                            }
                          >
                            View {d.name} on MusicBrainz
                          </a>
                        </div>
                      )}
                    </Remote>
                  )}
                </li>
              );
            })}
          </ul>
        )
      }
    </Remote>
  );
}
