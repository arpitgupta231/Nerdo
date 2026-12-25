"use client";
import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Star } from "lucide-react";
import type { Title } from "@/modules/culture-types";
import type { LibraryDetail } from "@/modules/library-types";
import { Remote } from "./remote";
import { Poster } from "./title";
import { Personal } from "./personal";

export function TitleDetails({ id, back }: { id: string; back: string }) {
  return (
    <article className="space-y-6">
      <Link
        href={back}
        className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline"
      >
        <ArrowLeft aria-hidden size={18} /> Discover
      </Link>
      <Remote<Title> path={"catalog/" + id}>
        {(title) => <DetailsBody title={title} />}
      </Remote>
    </article>
  );
}

function DetailsBody({ title }: { title: Title }) {
  const { id } = title;
  const [aggregate, setAggregate] =
    useState<Pick<Title, "average" | "ratingCount">>(title);
  return (
    <>
      {title.backdrop && (
        <div className="relative aspect-[2/1] overflow-hidden rounded-3xl border-2 border-foreground sm:aspect-[3/1]">
          <Image
            src={title.backdrop}
            fill
            unoptimized
            alt=""
            className="object-cover"
          />
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[1fr_20rem] lg:grid-cols-[1fr_23rem]">
        <div className="space-y-6">
          <div className="grid grid-cols-[28%_1fr] items-start gap-5">
            <div
              className={title.backdrop ? "relative -mt-16 ml-3 sm:-mt-24" : ""}
            >
              <Poster title={title} />
            </div>
            <div className="min-w-0 space-y-3">
              <p className="text-sm font-bold uppercase tracking-widest">
                {title.kind === "movie" ? "Movie" : "TV show"}{" "}
                {title.date && " · " + title.date}
              </p>
              <h1 className="text-4xl wrap-anywhere sm:text-6xl">
                {title.title}
              </h1>
              <Link
                prefetch={false}
                className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
                href={"/feed?kind=title&id=" + id}
              >
                Write a post
              </Link>
              <p className="font-semibold text-muted-foreground">
                {title.genres.join(" · ")}
              </p>
              <p
                aria-live="polite"
                className="flex flex-wrap items-center gap-1 text-sm font-bold"
              >
                <Star className="fill-primary" size={18} aria-hidden />
                {aggregate.average === null
                  ? "No Nerdo ratings yet"
                  : aggregate.average.toFixed(1) +
                    " / 5 · " +
                    aggregate.ratingCount +
                    " Nerdo " +
                    (aggregate.ratingCount === 1 ? "rating" : "ratings")}
              </p>
            </div>
          </div>
          <p className="max-w-prose text-lg leading-relaxed">
            {title.overview || "No synopsis available."}
          </p>
          {title.directors.length > 0 && (
            <section>
              <h2 className="mb-2 text-2xl">Directed by</h2>
              {title.directors.join(", ")}
            </section>
          )}
          {title.cast.length > 0 && (
            <section>
              <h2 className="mb-2 text-2xl">Cast</h2>
              {title.cast.join(", ")}
            </section>
          )}
        </div>
        <aside className="min-w-0 rounded-3xl border-2 border-foreground bg-white px-4 py-2 shadow-[4px_4px_0_var(--foreground)] sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl">My library</h2>
            <Link
              href="/library"
              aria-label="View my library"
              className="inline-flex min-h-11 items-center gap-1 text-xs font-bold underline-offset-4 hover:underline"
            >
              View all <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
          <Remote<LibraryDetail> path={"library?id=" + id}>
            {(data) => (
              <Personal initial={data} id={id} onUpdate={setAggregate} />
            )}
          </Remote>
        </aside>
      </div>
    </>
  );
}
