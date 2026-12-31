"use client";
import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, PenLine, Star } from "lucide-react";
import { quietInk } from "@/components/ui/editorial-styles";
import type { CatalogDetail } from "@/modules/catalog-contract";
import type { LibraryDetail } from "@/modules/library-types";
import {
  TitleLoading,
  titleGrid,
  detailLabel,
  posterGrid,
  backdropSize,
} from "./catalog-loading";
import { Remote } from "./remote";
import { Poster } from "./title";
import { Personal } from "./personal";
import { CatalogDescription } from "./catalog-description";
import { RelatedPosts } from "./related-posts";

export function TitleDetails({ id, back }: { id: string; back: string }) {
  return (
    <article className="@container mb-auto w-full space-y-6 sm:space-y-6">
      <Link
        href={back}
        className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden size={18} />{" "}
        {new URLSearchParams(back.split("?")[1]).get("q")
          ? "Back to results"
          : "Back to Discover"}
      </Link>
      <Remote<CatalogDetail>
        loading={<TitleLoading />}
        missing={
          <section role="status" className="space-y-3">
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

function DetailsBody({ title }: { title: CatalogDetail }) {
  const { id } = title;
  const [aggregate, setAggregate] =
    useState<Pick<CatalogDetail, "average" | "ratingCount">>(title);
  return (
    <>
      {title.backdrop && (
        <div className={backdropSize}>
          <Image
            src={title.backdrop}
            fill
            unoptimized
            alt=""
            className="object-cover"
          />
        </div>
      )}
      <div className={titleGrid}>
        <div className="space-y-7 wrap-anywhere sm:space-y-6">
          <div className={posterGrid}>
            <div
              className={
                "w-[28%] @min-[17rem]:w-auto" +
                (title.backdrop ? " relative -mt-16 ml-3 sm:-mt-24" : "")
              }
            >
              <Poster title={title} />
            </div>
            <div className="min-w-0 space-y-2 @min-[32rem]/poster:space-y-4">
              <p className={detailLabel}>
                {title.kind === "movie" ? "Movie" : "TV show"}
                {title.classification === "anime" && " · Anime"}
                {title.date && " · " + title.date}
              </p>
              <h1 className="text-balance text-3xl wrap-anywhere @min-[21rem]/poster:text-4xl @min-[32rem]/poster:text-5xl @min-[42rem]/poster:text-6xl">
                {title.title}
              </h1>

              {title.genres.length > 0 && (
                <p className="font-semibold text-muted-foreground">
                  {title.genres.join(" · ")}
                </p>
              )}
              <p
                aria-live="polite"
                className="flex items-center gap-1 text-sm font-bold"
              >
                <Star className="shrink-0 fill-primary" size={18} aria-hidden />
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
                className={quietInk}
                href={"/feed?kind=title&id=" + id}
              >
                <PenLine aria-hidden size={16} /> Write a post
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
          <CatalogDescription
            overview={title.overview}
            source={
              title.descriptionSource?.kind === title.kind
                ? title.descriptionSource
                : undefined
            }
          />
          {(title.directors.length > 0 || title.cast.length > 0) && (
            <div className="grid gap-4 border-t border-foreground/15 pt-5 leading-relaxed @min-[56rem]:grid-cols-[1fr_2fr]">
              {title.directors.length > 0 && (
                <section className="only:col-span-full">
                  <h2 className="mb-1 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                    Directed by
                  </h2>
                  {title.directors.join(", ")}
                </section>
              )}
              {title.cast.length > 0 && (
                <section className="only:col-span-full">
                  <h2 className="mb-1 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                    Cast
                  </h2>
                  {title.cast.join(", ")}
                </section>
              )}
            </div>
          )}
        </div>
        <aside
          id="my-library"
          tabIndex={-1}
          className="min-w-0 scroll-mt-4 rounded-2xl border border-foreground/15 bg-surface p-4 sm:p-5"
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
      <RelatedPosts kind="title" id={id} />
    </>
  );
}
