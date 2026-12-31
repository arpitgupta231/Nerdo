"use client";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Disc3, Music2 } from "lucide-react";
import type { CatalogTitle } from "@/modules/catalog-contract";
import {
  appleChart,
  appleTrackChart,
  type AppleChart,
  type AppleTrackChart,
} from "@/modules/apple-charts-contract";
import { Remote } from "./remote";
import { itunesHref } from "./music-results";
import { Meta, Poster } from "./title";
import { OpeningDetails } from "./catalog-loading";

const shelfGrid =
  "grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 lg:grid-cols-5 lg:gap-x-6 [&>:nth-child(5)]:hidden lg:[&>:nth-child(5)]:block";

function Shelf({
  heading,
  children,
  source,
  browse,
}: {
  heading: string;
  children: React.ReactNode;
  source: string;
  browse?: string;
}) {
  return (
    <section
      className="space-y-4 border-b border-foreground/15 pb-7 last:border-0 sm:pb-8"
      aria-label={heading}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl sm:text-3xl">{heading}</h2>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {source}
          </p>
        </div>
        {browse && (
          <Link
            prefetch={false}
            href={browse}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-bold underline-offset-4 hover:underline"
          >
            Browse all <span className="sr-only">{heading.toLowerCase()}</span>
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
function Skeleton({
  label,
  posters = false,
}: {
  label: string;
  posters?: boolean;
}) {
  return (
    <div role="status">
      <span className="sr-only">Loading {label}</span>
      <div
        aria-hidden
        className={
          "motion-safe:animate-pulse " +
          (posters ? shelfGrid : "grid gap-4 sm:grid-cols-2")
        }
      >
        {Array.from({ length: posters ? 5 : 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div
              className={
                posters
                  ? "aspect-[2/3] rounded-xl bg-foreground/10"
                  : "min-h-16 rounded-lg bg-foreground/10"
              }
            />
            <div className="h-3 w-4/5 bg-foreground/10" />
            {posters && <div className="h-3 w-1/2 bg-foreground/10" />}
          </div>
        ))}
      </div>
    </div>
  );
}
function ScreenShelf({ kind }: { kind: "movie" | "tv" }) {
  const label = kind === "movie" ? "Trending films" : "Trending TV";
  const path =
    "catalog?" + new URLSearchParams({ kind, section: "trending", page: "1" });
  return (
    <Shelf
      heading={label}
      source="TMDB · this week"
      browse={"/catalog?kind=" + kind + "&section=trending"}
    >
      <Remote<{ items: CatalogTitle[] }>
        path={path}
        loading={<Skeleton label={label} posters />}
      >
        {({ items }) =>
          items.length ? (
            <ul className={shelfGrid}>
              {items.slice(0, 5).map((title) => (
                <li key={title.id} className="min-w-0">
                  <Link
                    prefetch={false}
                    href={"/catalog/" + title.id}
                    className="group relative block rounded-xl"
                  >
                    <Poster title={title} />
                    <h3 className="mt-3 mb-1 font-display text-base leading-tight font-bold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline sm:text-lg">
                      {title.title}
                    </h3>
                    <Meta title={title} />
                    <OpeningDetails />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">No trending titles available.</p>
          )
        }
      </Remote>
    </Shelf>
  );
}
export function AlbumChartRows({ data }: { data: AppleChart }) {
  const chart = appleChart.safeParse(data).data;
  if (!chart) return <p role="status">Album chart unavailable.</p>;
  return (
    <ol className="grid gap-x-5 sm:grid-cols-2">
      {chart.albums.map((album) => (
        <li
          key={album.id}
          className="flex min-w-0 items-center gap-2 border-b border-foreground/10"
        >
          <Link
            prefetch={false}
            href={itunesHref("album", album.id)}
            className="group relative flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3"
          >
            <span className="w-7 shrink-0 font-display text-xl font-bold tabular-nums">
              {album.rank}
            </span>
            <Disc3
              size={26}
              className="hidden shrink-0 text-muted-foreground lg:block"
              aria-hidden
            />
            <span className="min-w-0 flex-1 wrap-anywhere">
              <strong className="block font-display group-hover:underline">
                {album.name}
              </strong>
              <span className="line-clamp-1 text-sm text-muted-foreground">
                {album.artist}
              </span>
            </span>
            <ChevronRight
              size={18}
              aria-hidden
              className="hidden shrink-0 lg:block"
            />
            <OpeningDetails />
          </Link>
          <a
            href={album.url}
            referrerPolicy="no-referrer"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg text-xs font-semibold text-muted-foreground hover:bg-foreground/5 hover:text-foreground sm:px-2"
            title="Open on Apple Music"
            aria-label={"View " + album.name + " on Apple Music"}
          >
            <span className="sr-only sm:not-sr-only">Apple Music</span>
            <ArrowUpRight size={16} aria-hidden />
          </a>
        </li>
      ))}
    </ol>
  );
}
function AlbumShelf() {
  return (
    <Shelf heading="Top albums" source="Apple Music · India">
      <Remote<AppleChart>
        path="discover/charts/albums"
        loading={<Skeleton label="top albums" />}
      >
        {(data) => <AlbumChartRows data={data} />}
      </Remote>
      <p className="text-xs text-muted-foreground">
        Chart order from Apple Music. Select an album for Nerdo details, or
        follow its source link.
      </p>
    </Shelf>
  );
}
export function TrackChartRows({ data }: { data: AppleTrackChart }) {
  const chart = appleTrackChart.safeParse(data).data;
  if (!chart) return <p role="status">Track chart unavailable.</p>;
  return (
    <>
      <ol className="grid gap-x-5 sm:grid-cols-2">
        {chart.tracks.map((item) => (
          <li key={item.id} className="min-w-0 border-b border-foreground/10">
            <a
              href={item.url}
              referrerPolicy="no-referrer"
              className="group flex items-center min-h-16 gap-3 py-3"
              aria-label={"View " + item.name + " on Apple Music"}
            >
              <span className="w-7 shrink-0 font-display text-xl font-bold tabular-nums">
                {item.rank}
              </span>
              <Music2
                size={26}
                className="shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <strong className="block font-display group-hover:underline">
                  {item.name}
                </strong>
                <span className="line-clamp-1 text-sm text-muted-foreground">
                  {item.artist}
                </span>
              </span>
              <ArrowUpRight size={18} aria-hidden className="shrink-0" />
            </a>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        Chart order from Apple Music. Select a track to open its Apple Music
        page.
      </p>
    </>
  );
}

function TrackShelf() {
  return (
    <Shelf heading="Top tracks" source="Apple Music · India">
      <Remote<AppleTrackChart>
        path="discover/charts/tracks"
        loading={<Skeleton label="top tracks" />}
      >
        {(data) => <TrackChartRows data={data} />}
      </Remote>
    </Shelf>
  );
}

function NerdoShelf() {
  return (
    <Shelf heading="Trending on Nerdo" source="Nerdo">
      <p className="rounded-xl border border-foreground/15 py-6 px-4 text-sm text-muted-foreground sm:px-6">
        We’ll need a few more ratings before trends can appear.
      </p>
    </Shelf>
  );
}

export function DiscoverTrends({ only }: { only?: "albums" }) {
  return (
    <div className="space-y-8">
      {!only && (
        <>
          <ScreenShelf kind="movie" />
          <ScreenShelf kind="tv" />
        </>
      )}
      <AlbumShelf />
      {!only && <TrackShelf />}
      {!only && <NerdoShelf />}
    </div>
  );
}
