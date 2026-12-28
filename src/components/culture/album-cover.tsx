"use client";
import Image from "next/image";
import { useState } from "react";
import { Disc3 } from "lucide-react";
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
          <div className="text-center text-sm">
            <Disc3 className="mx-auto mb-1 size-8 sm:size-14" aria-hidden />
            Cover unavailable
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
