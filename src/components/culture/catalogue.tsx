"use client";
import { MusicResults } from "./music-results";
import Link from "next/link";
import { Search } from "lucide-react";
import type { Title } from "@/modules/culture-types";
import { Remote } from "./remote";
import { Poster, Meta, Pager, pill } from "./title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Query = { kind: string; section: string; q: string; page: number };
function query({ kind, section, q, page }: Query) {
  return new URLSearchParams({
    kind,
    section,
    page: String(page),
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
  const prompt = "Search " + labels[kind].toLowerCase();
  const href = (change: Partial<Query>) =>
    "/catalog?" + query({ ...props, page: 1, ...change });
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-6xl sm:text-7xl">
          Discover<span className="text-primary">.</span>
        </h1>
        <form
          action="/catalog"
          role="search"
          className="flex w-full max-w-md gap-2"
        >
          <input type="hidden" name="kind" value={kind} />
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
            key={q}
            defaultValue={q}
            placeholder={prompt}
            className="min-w-0 rounded-full"
          />
          <Button aria-label="Search" type="submit">
            <Search />
          </Button>
        </form>
      </div>
      <div className="my-7 flex flex-wrap items-center justify-between gap-3 border-y border-foreground/30 py-3">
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
          <span className="text-sm font-bold">Source &middot; MusicBrainz</span>
        ) : (
          <nav aria-label="Discover" className="flex flex-wrap gap-4">
            {["trending", "popular", "upcoming"].map((s) => (
              <Link
                key={s}
                className="min-h-11 py-2 font-bold capitalize decoration-primary decoration-4 underline-offset-8 hover:underline aria-[current=page]:underline"
                href={href({ section: s, q: "" })}
                aria-current={section === s ? "page" : undefined}
              >
                {s}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {q && <h2 className="mb-6 text-3xl wrap-anywhere">Results for “{q}”</h2>}
      {music ? (
        <MusicResults key={kind + q} kind={kind} q={q} />
      ) : (
        <Remote<{ items: Title[]; page: number; pages: number }>
          path={"catalog?" + query(props)}
        >
          {({ items, page, pages }) => (
            <>
              {items.length === 0 ? (
                <p role="status" className="py-12 text-center">
                  No titles found. Try a different search or switch between
                  movies and TV.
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
                        className="block transition-transform hover:-translate-y-1"
                      >
                        <Poster title={title} />
                        <h3 className="mt-4 font-display text-lg leading-tight font-bold tracking-tight wrap-anywhere">
                          {title.title}
                        </h3>
                        <Meta title={title} />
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
