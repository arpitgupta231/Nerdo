"use client";
import { OpeningDetails } from "./catalog-loading";
import { MusicBrainzResults } from "./musicbrainz-results";
import { MusicResults } from "./music-results";
import Link from "next/link";
import { Search, X } from "lucide-react";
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
export function Catalogue(props: Query) {
  const { kind, q, section } = props;
  const music = kind === "artist" || kind === "release-group";
  const labels: Record<string, string> = {
    movie: "Movies",
    tv: "TV shows",
    artist: "Artists",
    "release-group": "Albums",
  };
  const Heading = q ? "h3" : "h2";
  const prompt = "Search " + labels[kind].toLowerCase();
  const href = (change: Partial<Query>) =>
    "/catalog?" + query({ ...props, page: 1, ...change });
  return (
    <section className="mb-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
        <h1 className="text-[min(3.75rem,20vw)] sm:text-7xl">
          Discover<span className="text-primary">.</span>
        </h1>
        <form
          action="/catalog"
          role="search"
          className="flex w-full max-w-md gap-2"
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
            className="min-w-0 rounded-full border border-foreground/60"
          />
          <button
            className={cn(accent, "size-12 shrink-0 px-0")}
            aria-label="Search"
            type="submit"
          >
            <Search />
          </button>
        </form>
      </div>
      <div className="my-4 flex flex-wrap sm:my-7 items-center justify-between gap-3 border-y border-foreground/30 py-3">
        <nav
          aria-label="Catalogue type"
          className="grid w-full grid-cols-2 gap-2 min-[405px]:flex min-[405px]:w-auto min-[405px]:flex-wrap min-[405px]:gap-1"
        >
          {Object.keys(labels).map((k) => (
            <Link
              key={k}
              className={pill}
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
          <nav aria-label="Discover" className="flex flex-wrap gap-4">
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
          <Link href={"/catalog?kind=" + kind} className={quietInk}>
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
              <p className="mb-4 text-sm font-semibold text-muted-foreground">
                Loading {labels[kind].toLowerCase()}…
              </p>
              <div
                aria-hidden
                className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "aspect-[2/3] rounded-xl bg-foreground/10",
                      [
                        "",
                        "",
                        "hidden sm:block",
                        "hidden md:block",
                        "hidden lg:block",
                      ][i],
                    )}
                  />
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
                <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {items.map((title) => (
                    <li key={title.id}>
                      <Link
                        href={
                          "/catalog/" +
                          title.id +
                          "?from=" +
                          encodeURIComponent("/catalog?" + query(props))
                        }
                        className="group relative block rounded-xl"
                      >
                        <Poster title={title} />
                        <Heading className="mt-4 font-display text-lg leading-tight font-bold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline">
                          {title.title}
                        </Heading>
                        <Meta title={title} />
                        <OpeningDetails />
                      </Link>
                    </li>
                  ))}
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
