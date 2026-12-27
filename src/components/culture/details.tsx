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
    <article className="@container mb-auto w-full space-y-6">
      <Link
        href={back}
        className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden size={18} />{" "}
        {new URLSearchParams(back.split("?")[1]).get("q")
          ? "Back to results"
          : "Back to Discover"}
      </Link>
      <Remote<Title>
        loading={
          <p role="status" className="py-8 font-bold">
            Loading title details…
          </p>
        }
        missing={
          <section className="space-y-3">
            <h1 className="text-4xl">Title not found</h1>
            <p>Go back to Discover to look for another title.</p>
          </section>
        }
        path={"catalog/" + id}
      >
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
      <div className="grid grid-cols-1 items-start gap-8 @min-[43rem]:grid-cols-[minmax(0,1fr)_20rem] @min-[56rem]:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-6 wrap-anywhere">
          <div className="grid grid-cols-1 items-start gap-5 @min-[17rem]:grid-cols-[28%_1fr]">
            <div
              className={
                "w-[28%] @min-[17rem]:w-auto" +
                (title.backdrop ? " relative -mt-16 ml-3 sm:-mt-24" : "")
              }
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
              <Link
                prefetch={false}
                className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
                href={"/feed?kind=title&id=" + id}
              >
                Write a post
              </Link>
            </div>
          </div>
          {(title.overview?.length > 160 || title.cast.length > 4) && (
            <a
              className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 @min-[43rem]:hidden"
              href="#my-library"
            >
              Jump to my library ↓
            </a>
          )}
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
        <aside
          id="my-library"
          tabIndex={-1}
          className="min-w-0 scroll-mt-4 border-y-2 py-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl">My library</h2>
            <Link
              href="/library"
              aria-label="View all library items"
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
