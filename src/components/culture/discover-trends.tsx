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

function Shelf({
  heading,
  children,
  source,
}: {
  heading: string;
  children: React.ReactNode;
  source: string;
}) {
  return (
    <section
      className="border-b border-foreground/25 pb-7 sm:pb-8 space-y-4"
      aria-label={heading}
    >
      <header className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-2xl sm:text-3xl">
          {heading}
          <span className="text-primary">.</span>
        </h2>
        <p className="text-xs font-semibold text-muted-foreground">{source}</p>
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
        className="grid grid-cols-2 gap-4 sm:grid-cols-4 motion-safe:animate-pulse"
      >
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <div
              className={
                posters
                  ? "aspect-[2/3] rounded-xl bg-foreground/10"
                  : "h-12 rounded-lg bg-foreground/10"
              }
            />
            <div className="h-3 w-4/5 bg-foreground/10" />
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
    <Shelf heading={label} source="TMDB · this week">
      <Remote<{ items: CatalogTitle[] }>
        path={path}
        loading={<Skeleton label={label} posters />}
      >
        {({ items }) =>
          items.length ? (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-5">
              {items.slice(0, 10).map((title) => (
                <li key={title.id} className="min-w-0">
                  <Link
                    prefetch={false}
                    href={
                      "/catalog/" +
                      title.id +
                      "?from=" +
                      encodeURIComponent(
                        "/catalog?kind=" + kind + "&section=trending",
                      )
                    }
                    className="group block space-y-2"
                  >
                    <Poster title={title} />
                    <h3 className="font-display font-bold wrap-anywhere group-hover:underline">
                      {title.title}
                    </h3>
                    <Meta title={title} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">No trending titles available.</p>
          )
        }
      </Remote>
      <Link
        prefetch={false}
        href={"/catalog?kind=" + kind + "&section=trending"}
        className="inline-flex min-h-11 items-center gap-2 font-semibold underline"
      >
        Browse all <ArrowUpRight size={16} aria-hidden />
      </Link>
    </Shelf>
  );
}
export function AlbumChartRows({ data }: { data: AppleChart }) {
  const chart = appleChart.safeParse(data).data;
  if (!chart) return <p role="status">Album chart unavailable.</p>;
  return (
    <ol className="grid gap-x-5 sm:grid-cols-2">
      {chart.albums.map((album) => (
        <li key={album.id} className="min-w-0 border-b border-foreground/10">
          <Link
            prefetch={false}
            href={itunesHref("album", album.id)}
            className="group flex items-center min-h-16 gap-3 py-3"
          >
            <span className="w-7 shrink-0 text-xl font-bold tabular-nums text-primary">
              {album.rank}
            </span>
            <Disc3 size={26} className="shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 wrap-anywhere">
              <strong className="block font-display group-hover:underline">
                {album.name}
              </strong>
              <span className="text-sm text-muted-foreground">
                {album.artist}
              </span>
            </span>
            <ChevronRight size={18} aria-hidden className="shrink-0" />
          </Link>
          <a
            href={album.url}
            referrerPolicy="no-referrer"
            className="ml-10 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-muted-foreground underline"
            aria-label={"View " + album.name + " on Apple Music"}
          >
            Apple Music <ArrowUpRight size={14} aria-hidden />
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
              <span className="w-7 shrink-0 text-xl font-bold tabular-nums text-primary">
                {item.rank}
              </span>
              <Music2 size={26} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <strong className="block font-display group-hover:underline">
                  {item.name}
                </strong>
                <span className="text-sm text-muted-foreground">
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
