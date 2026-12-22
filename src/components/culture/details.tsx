"use client";
import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Star } from "lucide-react";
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
        <aside className="rounded-3xl border-2 border-foreground min-w-0 bg-white p-3 sm:p-5 shadow-[5px_5px_0_var(--foreground)]">
          <h2 className="text-3xl">My library</h2>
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
