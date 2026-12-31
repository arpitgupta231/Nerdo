"use client";
import Image from "next/image";
import { useState } from "react";
import type { CoverSource } from "@/providers/cover-art-archive";
import { coverWidth } from "./catalog-loading";

export function AlbumCover({
  name,
  sources,
}: {
  name: string;
  sources: CoverSource[];
}) {
  const [attempt, setAttempt] = useState(0);
  const source = sources[attempt];
  return (
    <figure className={coverWidth}>
      <div className="grid aspect-square place-items-center overflow-hidden rounded-md border border-foreground/20 bg-primary/10">
        {source ? (
          <Image
            key={source.src}
            unoptimized
            width={250}
            height={250}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-contain"
            alt={
              name +
              (source.kind === "release-group"
                ? " release group cover"
                : " cover")
            }
            src={source.src}
            onError={() => setAttempt(attempt + 1)}
          />
        ) : (
          <div className="grid size-full place-items-center bg-primary/15">
            <svg
              viewBox="0 0 100 100"
              aria-hidden
              className="w-[86%] -rotate-12 drop-shadow-md"
            >
              <circle cx="50" cy="50" r="49" className="fill-ink" />
              {[46, 44, 42, 39, 37, 35, 32, 30, 28, 25, 23].map((r) => (
                <circle
                  key={r}
                  cx="50"
                  cy="50"
                  r={r}
                  className="fill-none stroke-paper/35"
                  strokeWidth=".4"
                />
              ))}
              <circle cx="50" cy="50" r="19" className="fill-primary" />
              <circle cx="50" cy="50" r="3" className="fill-ink" />
              <text
                x="50"
                y="44"
                textAnchor="middle"
                className="fill-ink font-display text-[7px] font-bold tracking-tight"
              >
                nerdo
              </text>
            </svg>
            <span className="sr-only">Cover unavailable</span>
          </div>
        )}
      </div>
      {source && (
        <figcaption className="mt-2 text-xs text-muted-foreground">
          {source.kind === "release-group"
            ? "Release group artwork"
            : source.rights
              ? "MusicBrainz release artwork"
              : "Edition artwork"}{" "}
          · Cover Art Archive
          {source.rights && (
            <>
              {source.kind === "release-group" && (
                <span className="block">May vary by edition.</span>
              )}
              <span className="block wrap-anywhere">
                {source.rights.credit}
              </span>
              <a
                className="inline-flex min-h-8 items-center underline underline-offset-4"
                href={source.rights.terms}
                referrerPolicy="no-referrer"
              >
                Image terms
              </a>
            </>
          )}
        </figcaption>
      )}
    </figure>
  );
}
