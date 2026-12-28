"use client";
import { OpeningDetails } from "./catalog-loading";
import { MusicBrainzResults } from "./musicbrainz-results";
import { MusicResults } from "./music-results";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import type { CatalogTitle } from "@/modules/catalog-contract";
import { Remote } from "./remote";
import { Poster, Meta, Pager, pill } from "./title";
import { accent, quietInk } from "@/components/ui/editorial-styles";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

type Query = {
  mb?: boolean;
  kind: string;
  section: string;
  q: string;
  page: number;
};
function query({ kind, section, q, page, mb }: Query) {
  return new URLSearchParams({
    kind,
    section,
    page: String(page),
    ...(mb && (kind === "artist" || kind === "release-group")
      ? { source: "musicbrainz" }
      : {}),
    ...(q ? { q } : {}),
  }).toString();
}
const grid =
  "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-6";
const feature = "col-span-full lg:col-span-3";
const spread =
  "grid grid-cols-[34%_minmax(0,1fr)] items-center gap-4 border-b border-foreground/25 pb-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[32%_minmax(0,1fr)] lg:border-r lg:border-b-0 lg:pr-6 lg:pb-0";
export function Catalogue(props: Query) {
  const { kind, q, section } = props;
  const music = kind === "artist" || kind === "release-group";
  const labels: Record<string, string> = {
    movie: "Movies",
    tv: "TV shows",
    artist: "Artists",
    "release-group": "Albums",
  };
  const lead = !q && props.page === 1;
  const Heading = q ? "h3" : "h2";
  const prompt = "Search " + labels[kind].toLowerCase();
  const href = (change: Partial<Query>) =>
    "/catalog?" + query({ ...props, page: 1, ...change });
  return (
    <section className="mb-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
        <h1 className="text-[min(3rem,15vw)] sm:text-6xl">
          Discover<span className="text-primary">.</span>
        </h1>
        <form
          action="/catalog"
          role="search"
          className="relative flex w-full max-w-lg items-center"
        >
          <input type="hidden" name="kind" value={kind} />
          {props.mb && (
            <input type="hidden" name="source" value="musicbrainz" />
          )}
          <Input
            type="search"
            aria-label={prompt}
            name="q"
            maxLength={music ? 100 : 120}
            pattern={music ? String.raw`\s*|.{2,}` : undefined}
            title={
              music
                ? "Enter at least two characters or clear the search."
                : undefined
            }
            key={kind + ":" + q}
            defaultValue={q}
            placeholder={prompt}
            className="h-13 min-w-0 rounded-full border-[1.5px] border-foreground/60 bg-background pr-14 pl-5 text-base"
          />
          <button
            className={cn(accent, "absolute right-1 size-11 shrink-0 px-0")}
            aria-label="Search"
            type="submit"
          >
            <Search />
          </button>
        </form>
      </div>
      <div className="mt-4 mb-5 flex flex-wrap items-center justify-between gap-x-4 border-y border-foreground/30 py-1.5 sm:mt-6 sm:mb-7">
        <nav
          aria-label="Catalogue type"
          className="grid w-full grid-cols-4 gap-0.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-1"
        >
          {Object.keys(labels).map((k) => (
            <Link
              key={k}
              className={cn(
                pill,
                "border-0 rounded-lg px-0 text-xs hover:bg-foreground/5 aria-[current=page]:hover:bg-foreground min-[375px]:text-sm sm:px-4",
              )}
              href={href({ kind: k })}
              aria-current={kind === k ? "page" : undefined}
            >
              {labels[k]}
            </Link>
          ))}
        </nav>
        {music ? (
          <div className="flex flex-wrap items-center gap-x-4 text-sm font-bold">
            {props.mb ? (
              <span>
                MusicBrainz &middot; Open an artist or album to tag it in a
                post.
              </span>
            ) : (
              <span>
                iTunes (US) &middot; Read-only. These results cannot be tagged
                in posts or saved to Library.
              </span>
            )}
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              href={href({ mb: !props.mb })}
            >
              {props.mb
                ? "Browse iTunes (US)"
                : "Search MusicBrainz to tag a post"}
            </Link>
          </div>
        ) : (
          <nav
            aria-label="Discover"
            className="flex flex-wrap gap-4 max-sm:w-full max-sm:justify-evenly max-sm:text-sm"
          >
            {["trending", "popular", "upcoming"].map((s) => (
              <Link
                key={s}
                className="inline-flex min-h-11 items-center py-2 font-bold capitalize text-muted-foreground aria-[current=page]:text-foreground decoration-foreground decoration-4 underline-offset-8 hover:underline aria-[current=page]:underline"
                href={href({ section: s, q: "" })}
                aria-current={section === s ? "page" : undefined}
              >
                {s}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {q && (
        <div className="mb-2 flex flex-wrap sm:mb-6 items-center justify-between gap-x-4">
          <h2 className="min-w-0 text-3xl wrap-anywhere">Results for “{q}”</h2>
          <Link
            href={
              props.mb
                ? "/catalog?kind=" + kind + "&source=musicbrainz"
                : "/catalog?kind=" + kind
            }
            className={quietInk}
          >
            <X size={16} aria-hidden />
            Clear search
          </Link>
        </div>
      )}
      {music ? (
        props.mb ? (
          <MusicBrainzResults key={kind + q} kind={kind} q={q} />
        ) : (
          <MusicResults key={kind + q} kind={kind} q={q} />
        )
      ) : (
        <Remote<{ items: CatalogTitle[]; page: number; pages: number }>
          loading={
            <div role="status">
              <p className="sr-only">
                Loading {labels[kind].toLowerCase()}&hellip;
              </p>
              <div
                aria-hidden
                className={cn(grid, "motion-safe:animate-pulse")}
              >
                {lead && (
                  <div className={cn(feature, spread)}>
                    <div className="aspect-[2/3] rounded-xl bg-foreground/10" />
                    <div className="space-y-4">
                      <div className="h-3 w-1/3 bg-foreground/10" />
                      <div className="h-9 w-4/5 bg-foreground/10" />
                      <div className="h-16 bg-foreground/10" />
                    </div>
                  </div>
                )}
                {Array.from({ length: lead ? 2 : 5 }, (_, i) => (
                  <div
                    key={i}
                    className={
                      [
                        "",
                        "",
                        "hidden sm:block",
                        "hidden md:block",
                        "hidden lg:block",
                      ][i]
                    }
                  >
                    <div className="aspect-[2/3] rounded-xl bg-foreground/10" />
                    <div className="mt-3 h-4 w-4/5 bg-foreground/10" />
                    <div className="mt-2 h-3 w-1/2 bg-foreground/10" />
                  </div>
                ))}
              </div>
            </div>
          }
          path={"catalog?" + query(props)}
        >
          {({ items, page, pages }) => (
            <>
              {items.length === 0 ? (
                <p
                  role="status"
                  className="max-w-prose py-1 text-base sm:py-4 sm:text-lg text-muted-foreground"
                >
                  {page > 1 && page > pages
                    ? "There are no more titles on this page."
                    : q
                      ? "No titles found. Try another spelling or switch between movies and TV."
                      : "No titles here yet. Try another section above."}
                </p>
              ) : (
                <ul className={grid}>
                  {items.map((title, index) => {
                    const featured = lead && index === 0;
                    return (
                      <li
                        className={cn("min-w-0", featured && feature)}
                        key={title.id}
                      >
                        <Link
                          href={
                            "/catalog/" +
                            title.id +
                            "?from=" +
                            encodeURIComponent("/catalog?" + query(props))
                          }
                          className={cn(
                            "group relative block",
                            featured ? spread : "rounded-xl",
                          )}
                        >
                          <Poster title={title} />
                          <div className="min-w-0">
                            {featured && (
                              <p className="mb-2 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest">
                                <span
                                  aria-hidden
                                  className="h-1.5 w-5 bg-primary"
                                />
                                {section}
                              </p>
                            )}
                            <Heading
                              className={cn(
                                "font-display leading-tight font-bold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline",
                                featured
                                  ? "mb-1 text-2xl sm:text-4xl"
                                  : "mt-3 text-base sm:text-lg",
                              )}
                            >
                              {title.title}
                            </Heading>
                            <Meta title={title} />
                            {featured && (
                              <>
                                {title.overview && (
                                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed wrap-anywhere sm:line-clamp-4 lg:text-base">
                                    {title.overview}
                                  </p>
                                )}
                                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold">
                                  View details{" "}
                                  <ArrowUpRight aria-hidden size={16} />
                                </span>
                              </>
                            )}
                          </div>
                          <OpeningDetails />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Pager
                page={page}
                pages={Math.min(500, pages)}
                href={(page) => href({ page })}
              />
            </>
          )}
        </Remote>
      )}
    </section>
  );
}
