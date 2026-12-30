"use client";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { AlbumSource, AlbumRating } from "@/modules/album-contract";
import { Rating } from "./personal";
import { Remote, useLibraryAction } from "./remote";

export function AlbumRatingPanel({ source }: { source: AlbumSource }) {
  return (
    <section
      aria-label="Album rating"
      className="mt-4 max-w-md rounded-xl border border-foreground/20 px-4 py-3 sm:py-2"
    >
      <Remote<AlbumRating>
        path={"library/album?" + new URLSearchParams(source)}
        guestMessage="Sign in to rate or favourite this album."
        failureDisclosure="Rate album"
        loading={
          <p className="py-2 text-sm" role="status">
            Loading ratings…
          </p>
        }
      >
        {(initial) => <AlbumStars source={source} initial={initial} />}
      </Remote>
    </section>
  );
}
export function AlbumStars({
  initial,
  source,
}: {
  initial: AlbumRating;
  source: AlbumSource;
}) {
  const [entry, setEntry] = useState(initial);
  const { send, pending, status } = useLibraryAction();
  const edition = entry.target.provider === "itunes";
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 pt-1">
        <h2 className="text-base font-bold">
          {edition ? "Rate this edition" : "Rate album"}
        </h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {entry.average === null
            ? "No ratings yet"
            : `Nerdo · ${entry.average.toFixed(1)} / 5 · ${entry.ratingCount} ${entry.ratingCount === 1 ? "rating" : "ratings"}`}
        </p>
      </div>
      <Rating
        value={entry.rating}
        pending={pending}
        change={(rating) =>
          void send<AlbumRating>(
            "/album",
            "PATCH",
            { source, target: entry.target, rating },
            setEntry,
            rating === null ? "Rating cleared" : "Rating saved",
          )
        }
      />
      <Button
        size="sm"
        className="mt-2 gap-1.5 shadow-none"
        disabled={pending}
        variant={entry.favourite ? "default" : "outline"}
        aria-pressed={entry.favourite}
        onClick={() =>
          void send<AlbumRating>(
            "/album",
            "PATCH",
            { source, target: entry.target, favourite: !entry.favourite },
            setEntry,
            entry.favourite ? "Favourite removed" : "Favourite saved",
          )
        }
      >
        <Heart aria-hidden className={entry.favourite ? "fill-current" : ""} />
        Favourite
      </Button>
      {status}
    </>
  );
}
