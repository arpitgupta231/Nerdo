import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { ArtistRelease } from "@/modules/music-contract";
import { OpeningDetails } from "./catalog-loading";

type Context = { artist?: string; search?: string; release?: string };
function ReleaseList({
  items,
  artist,
  search,
  release,
}: { items: ArtistRelease[] } & Context) {
  const target = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = target.current;
    if (!link || document.activeElement !== document.body) return;
    const details = link.closest("details");
    if (details) details.open = true;
    link.focus();
  }, [release]);
  const suffix = artist
    ? "?" + new URLSearchParams({ artist, ...(search ? { q: search } : {}) })
    : "";
  return (
    <ul>
      {items.map(({ id, title, firstReleaseDate }) => (
        <li key={id} className="border-b border-foreground/15">
          <Link
            prefetch={false}
            href={"/catalog/music/album/" + id + suffix}
            ref={id === release ? target : undefined}
            className="group relative flex min-h-12 items-center gap-3 py-2 hover:bg-foreground/5 max-sm:py-3"
          >
            <span className="w-12 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
              {firstReleaseDate?.slice(0, 4) ?? (
                <>
                  <span aria-hidden>—</span>
                  <span className="sr-only">Year unknown</span>
                </>
              )}
            </span>
            <span className="min-w-0 flex-1 font-display text-lg font-bold tracking-tight group-hover:underline">
              {title}
            </span>
            <ArrowUpRight aria-hidden className="size-4 shrink-0" />
            <OpeningDetails />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const categories = [
  ["Album", "Albums"],
  ["EP", "EPs"],
  ["Single", "Singles"],
] as const;
const preview = 4;

export function Discography({
  releases,
  ...context
}: {
  releases: ArtistRelease[] | null;
} & Context) {
  return (
    <section aria-labelledby="discography" className="border-t-2 pt-7 sm:pt-5">
      <h2 id="discography" className="text-3xl">
        Selected discography
      </h2>
      {!releases?.length ? (
        <p role="status" className="mt-2 text-muted-foreground">
          {releases === null
            ? "Discography unavailable from MusicBrainz."
            : "No albums, EPs or singles in this selection."}
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Up to 25 release groups from MusicBrainz, grouped by type.
          </p>
          {categories.map(([type, label]) => {
            const items = releases.filter((item) => item.type === type);
            if (!items.length) return null;
            return (
              <section key={type} className="mt-8 sm:mt-6">
                <h3 className="flex items-center gap-2 border-b border-foreground pb-2 font-display text-xl font-bold">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full bg-primary"
                  />
                  {label}
                </h3>
                <ReleaseList items={items.slice(0, preview)} {...context} />
                {items.length > preview && (
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-3 text-sm font-bold hover:bg-foreground/5 [&::-webkit-details-marker]:hidden">
                      More {type === "EP" ? label : label.toLowerCase()} (
                      {items.length - preview})
                      <ChevronDown
                        aria-hidden
                        size={16}
                        className="shrink-0 transition-transform group-open:rotate-180"
                      />
                    </summary>
                    <ReleaseList items={items.slice(preview)} {...context} />
                  </details>
                )}
              </section>
            );
          })}
        </>
      )}
    </section>
  );
}
