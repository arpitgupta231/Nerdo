"use client";
import { startTransition, useOptimistic, useRef } from "react";
import { useRouter } from "next/navigation";
import { OpeningDetails } from "./catalog-loading";
import { MusicBrainzResults } from "./musicbrainz-results";
import { MusicResults } from "./music-results";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import type { CatalogTitle } from "@/modules/catalog-contract";
import { Remote } from "./remote";
import { Poster, Meta, Pager, pill } from "./title";
import { quietInk } from "@/components/ui/editorial-styles";
import { cn } from "@/lib/utils";
import { DiscoverSearch } from "./discover-search";
import { CommunityResults } from "./community-results";
import { PeopleResults } from "./people-results";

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
export function catalogSearch({ kind, mb }: Query, value: string) {
  const q = value.trim();
  const params = new URLSearchParams({ kind });
  if (mb) params.set("source", "musicbrainz");
  params.set("q", q);
  return {
    href: "/catalog?" + params,
    results: { kind, mb, q, section: q ? "search" : "trending", page: 1 },
  };
}

const grid =
  "grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-7 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-6";
const feature = "col-span-full lg:col-span-3";
const spread =
  "grid grid-cols-[34%_minmax(0,1fr)] items-center gap-4 border-b border-foreground/25 pb-6 sm:pb-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[32%_minmax(0,1fr)] lg:border-r lg:border-b-0 lg:pr-6 lg:pb-0";
export function Catalogue(current: Query) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  // Start the existing results request while the App Router resolves the URL.
  const [props, preview] = useOptimistic(current);
  const { kind, q, section } = props;
  const music = kind === "artist" || kind === "release-group";
  const community = kind === "community";
  const people = kind === "people";
  const labels: Record<string, string> = {
    movie: "Movies",
    tv: "TV shows",
    artist: "Artists",
    "release-group": "Albums",
    community: "Communities",
    people: "People",
  };
  const lead = !q && props.page === 1;
  const Heading = q ? "h3" : "h2";
  const prompt = "Search " + labels[kind].toLowerCase();
  const href = (change: Partial<Query>) =>
    "/catalog?" + query({ ...props, page: 1, ...change });
  return (
    <section className="mb-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[min(3rem,15vw)] sm:text-6xl"
        >
          Discover<span className="text-primary">.</span>
        </h1>
        <DiscoverSearch
          key={kind + ":" + q}
          kind={kind}
          q={q}
          music={music}
          mb={props.mb}
          prompt={prompt}
          onSearch={(value) => {
            const search = catalogSearch(props, value);
            // The keyed search field unmounts when the query changes.
            heading.current?.focus({ preventScroll: true });
            startTransition(() => {
              preview(search.results);
              router.push(search.href);
            });
          }}
        />
      </div>
      <div className="mt-6 mb-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-foreground/30 py-2 sm:mt-6 sm:mb-7 sm:gap-y-0 sm:py-1.5">
        <nav
          aria-label="Catalogue type"
          className="grid w-full grid-cols-3 gap-1 min-[600px]:grid-cols-6 sm:flex sm:w-auto sm:flex-wrap sm:gap-1"
        >
          {Object.keys(labels).map((k) => (
            <Link
              prefetch={false}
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
          <nav
            aria-label="Music source"
            className="flex items-center gap-4 text-sm"
          >
            {[false, true].map((mb) => (
              <Link
                prefetch={false}
                key={String(mb)}
                href={href({ mb })}
                aria-current={!!props.mb === mb ? "page" : undefined}
                className="inline-flex min-h-11 items-center text-muted-foreground hover:underline aria-[current=page]:font-bold aria-[current=page]:text-foreground"
              >
                {mb ? "MusicBrainz" : "iTunes (US)"}
              </Link>
            ))}
          </nav>
        ) : community || people ? null : (
          <nav
            aria-label="Discover"
            className="flex flex-wrap gap-4 max-sm:w-full max-sm:justify-evenly max-sm:text-sm"
          >
            {["trending", "popular", "upcoming"].map((s) => (
              <Link
                prefetch={false}
                key={s}
                onNavigate={() =>
                  startTransition(() =>
                    preview({ ...props, q: "", section: s, page: 1 }),
                  )
                }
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
        <div className="mb-5 flex flex-wrap sm:mb-6 items-center justify-between gap-x-4">
          <h2 className="min-w-0 text-3xl wrap-anywhere">Results for “{q}”</h2>
          <Link
            prefetch={false}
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
      {community ? (
        <CommunityResults q={q} />
      ) : people ? (
        <PeopleResults q={q} />
      ) : music ? (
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
                          prefetch={false}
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
