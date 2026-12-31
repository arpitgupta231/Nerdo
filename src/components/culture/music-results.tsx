"use client";
import Link from "next/link";
import type { MusicKind } from "@/modules/music-contract";
import type {
  ITunesAlbum,
  ITunesItem,
  ITunesKind,
} from "@/modules/itunes-contract";
import { MusicRowsLoading, OpeningDetails } from "./catalog-loading";
import { Remote } from "./remote";
import { Disc3, Mic2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
export function MusicResults({ kind, q }: { kind: MusicKind; q: string }) {
  const artist = kind === "artist";
  const entity = artist ? "artist" : "album";
  if (q.length < 2)
    return (
      <div className="flex items-center gap-4 rounded-xl bg-foreground/5 px-4 py-6 sm:p-7">
        {artist ? (
          <Mic2 className="shrink-0" aria-hidden />
        ) : (
          <Disc3 className="shrink-0" aria-hidden />
        )}
        <div>
          <h2 className="mb-1 text-2xl">
            {artist ? "Find an artist" : "Find an album"}
          </h2>
          <p role="status" className="text-sm text-muted-foreground">
            Enter at least two characters to search by{" "}
            {artist ? "artist name" : "album title"}.
          </p>
        </div>
      </div>
    );
  return (
    <Remote<{ items: ITunesItem[] }>
      loading={<MusicRowsLoading artist={artist} />}
      path={"music/itunes?" + new URLSearchParams({ kind: entity, q })}
    >
      {({ items }) =>
        items.length === 0 ? (
          <p
            role="status"
            className="rounded-xl bg-foreground/5 px-5 py-8 text-center font-medium text-muted-foreground"
          >
            No US iTunes matches. Try another spelling.
          </p>
        ) : (
          <MusicRows items={items} search={{ kind: entity, q }} />
        )
      }
    </Remote>
  );
}

export type MusicSearch = { kind: ITunesKind; q: string };

export function itunesHref(kind: ITunesKind, id: string, search?: MusicSearch) {
  const path = "/catalog/music/itunes/" + kind + "/" + id;
  if (!search) return path;
  const params = new URLSearchParams({ q: search.q });
  if (search.kind !== kind) params.set("from", search.kind);
  return path + "?" + params;
}

export function albumFacts(item: ITunesAlbum, fullDate = false) {
  return [
    fullDate ? item.releaseDate : item.releaseDate?.slice(0, 4),
    item.genre,
    item.trackCount &&
      item.trackCount + (item.trackCount === 1 ? " track" : " tracks"),
    item.advisory === "explicit"
      ? "Explicit"
      : item.advisory === "cleaned"
        ? "Clean"
        : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function MusicRows({
  items,
  search,
  discography = false,
}: {
  items: ITunesItem[];
  search?: MusicSearch;
  discography?: boolean;
}) {
  const names = new Map<string, number>();
  for (const item of items)
    names.set(item.name, (names.get(item.name) ?? 0) + 1);
  return (
    <ul className="divide-y divide-foreground/20">
      {items.map((item, index) => {
        const Icon = item.kind === "artist" ? Mic2 : Disc3;
        return (
          <li key={item.id}>
            <Link
              prefetch={false}
              href={itunesHref(item.kind, item.id, search)}
              className={cn(
                "group relative flex w-full cursor-pointer items-center gap-4 rounded-lg px-2 py-4 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-2",
                !discography && "py-5 sm:py-4",
              )}
            >
              <Icon
                aria-hidden
                className="size-9 shrink-0 rounded-full bg-primary/15 p-2 transition-colors group-hover:bg-primary group-hover:text-ink"
              />
              <span className="min-w-0 grow text-sm leading-relaxed text-muted-foreground wrap-anywhere">
                <strong className="mb-0.5 block font-display text-lg leading-tight tracking-tight text-foreground sm:text-xl">
                  {item.name}
                </strong>
                {item.kind === "artist"
                  ? item.genre
                  : [item.artistCredit, albumFacts(item, discography)]
                      .filter(Boolean)
                      .join(" · ")}
                {(names.get(item.name) ?? 0) > 1 && (
                  <span className="block text-sm text-muted-foreground">
                    {discography
                      ? "Listing " + (index + 1)
                      : "Store ID " + item.id}
                  </span>
                )}
              </span>
              <OpeningDetails />
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
