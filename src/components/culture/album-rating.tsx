"use client";
import { Heart, Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import type { LibraryEntry } from "@/modules/library-types";
import type { AlbumSource, AlbumRating } from "@/modules/album-contract";
import { Rating, ActivityForms } from "./personal";
import { Remote, useLibraryAction } from "./remote";

export function AlbumRatingPanel({ source }: { source: AlbumSource }) {
  return (
    <section
      aria-label="Album rating"
      className="mt-4 max-w-md rounded-xl border border-foreground/20 px-4 py-3 sm:py-2"
    >
      <Remote<AlbumRating>
        path={"library/album?" + new URLSearchParams(source)}
        guestMessage="Sign in to rate, review or log this album."
        failureDisclosure="Rate album"
        loading={
          <div
            role="status"
            className="flex items-center gap-3 py-2 motion-safe:animate-pulse"
          >
            <span className="sr-only">Loading ratings…</span>
            <div aria-hidden className="h-7 w-40 rounded bg-foreground/10" />
            <div aria-hidden className="h-7 w-20 rounded bg-foreground/10" />
          </div>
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
  const identity = { source, target: entry.target };
  function patch(fields: Partial<LibraryEntry>, message: string) {
    void send<AlbumRating>(
      "/album",
      "PATCH",
      { ...identity, ...fields },
      setEntry,
      message,
    );
  }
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
          patch({ rating }, rating === null ? "Rating cleared" : "Rating saved")
        }
      />
      <fieldset
        disabled={pending}
        className="min-w-0 text-sm [&_input]:accent-primary"
      >
        <div className="mb-3 grid grid-cols-2 gap-2">
          <Button
            size="sm"
            className="gap-1.5 px-1 text-xs shadow-none sm:text-sm [&_svg]:size-4"
            variant={entry.favourite ? "default" : "outline"}
            aria-pressed={entry.favourite}
            onClick={() =>
              patch(
                { favourite: !entry.favourite },
                entry.favourite ? "Favourite removed" : "Favourite saved",
              )
            }
          >
            <Heart
              aria-hidden
              className={entry.favourite ? "fill-current" : ""}
            />
            Favourite
          </Button>
          <Button
            size="sm"
            className="gap-1.5 px-1 text-xs shadow-none sm:text-sm [&_svg]:size-4"
            variant={entry.watchlist ? "default" : "outline"}
            aria-pressed={entry.watchlist}
            onClick={() =>
              patch(
                { watchlist: !entry.watchlist },
                entry.watchlist
                  ? "Removed from listen later"
                  : "Saved for later",
              )
            }
          >
            <Bookmark
              aria-hidden
              className={entry.watchlist ? "fill-current" : ""}
            />
            Listen later
          </Button>
        </div>
        <div className="[&_p]:text-xs [&_p:not(:empty)]:pb-2">{status}</div>
        <ActivityForms
          album
          group={"album-" + source.provider + "-" + source.id}
          entry={entry}
          patch={(fields) =>
            patch(
              fields,
              fields.review === null ? "Review deleted" : "Review saved",
            )
          }
          add={(fields, reset) =>
            void send(
              "/album",
              "POST",
              { ...identity, ...fields },
              reset,
              "Listen added to diary",
            )
          }
        />
      </fieldset>
    </>
  );
}
