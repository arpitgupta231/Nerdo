"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, Disc3, Heart, PenLine, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/editorial";
import { ProfileFavouriteCover } from "@/components/profile-favourite-cover";
import type {
  LibraryEntry,
  LibraryRow,
  UpdatedEntry,
} from "@/modules/library-types";
import { Rating, ActivityForms } from "./personal";
import { useLibraryAction } from "./remote";
import { ReviewHistory } from "./review-history";
import { audienceLabels } from "@/lib/feed-participation";

type ItemProps = {
  row: LibraryRow;
  view: string;
  collectionId: string;
  saved: (removed: boolean, message?: string) => void;
};
const day = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const logged = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});
const mediaLabels = { movie: "Movie", tv: "TV show", album: "Album" };

export function LibraryItem(props: ItemProps) {
  const { row, view } = props;
  const { title, note, review, spoiler, rating, favourite, date, loggedAt } =
    row;
  const album = title.kind === "album";
  const [editing, setEditing] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const url = "/catalog/" + title.id;
  const stamp = loggedAt ? logged.format(new Date(loggedAt)) : null;
  return (
    <li className="grid min-w-0 grid-cols-[clamp(4rem,21vw,5.5rem)_minmax(0,1fr)] items-start gap-x-3 py-4 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-x-5 sm:py-5">
      <Link
        href={url}
        prefetch={false}
        className="group rounded-lg"
        aria-label={"Open " + title.title}
      >
        {album && !title.poster ? (
          <span className="grid aspect-square place-items-center rounded-lg border border-foreground/20 bg-primary/10 text-foreground transition-colors group-hover:bg-primary/20">
            <Disc3
              aria-hidden
              strokeWidth={1.4}
              className="size-2/3 fill-primary"
            />
          </span>
        ) : (
          <ProfileFavouriteCover cover={title.poster} album={album} />
        )}
      </Link>
      <div className="min-w-0 wrap-anywhere">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            {date && (
              <time
                dateTime={date}
                title={stamp ? "Logged " + stamp : undefined}
                className="mb-1 block border-l-2 border-primary pl-2 text-xs font-bold tabular-nums sm:text-sm"
              >
                {day.format(new Date(date + "T00:00:00Z"))}
                {stamp && <span className="sr-only"> · Logged {stamp}</span>}
              </time>
            )}
            <h2 className="text-xl leading-tight tracking-tight sm:text-2xl">
              <Link href={url} prefetch={false} className="hover:underline">
                {title.title}
              </Link>
            </h2>
          </div>
          <button
            ref={edit}
            type="button"
            aria-haspopup="dialog"
            aria-label={"Edit " + title.title + " in your library"}
            title="Rate, review or log"
            className="-mt-2 -mr-1 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-bold hover:bg-foreground/10 sm:px-3"
            onClick={() => setEditing(true)}
          >
            <PenLine aria-hidden size={17} />
            <span className="hidden sm:inline">Edit</span>
          </button>
        </div>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">
          {mediaLabels[title.kind]}
          {title.date && " · " + title.date.slice(0, 4)}
          {album && !!title.artists?.length && " · " + title.artists.join(", ")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold tabular-nums">
          {rating !== null && (
            <span className="inline-flex items-center gap-1">
              <Star aria-hidden size={16} className="fill-primary" />
              <span className="sr-only">My rating</span>
              {rating}
              <span className="text-muted-foreground"> / 5</span>
            </span>
          )}
          {favourite && (
            <Heart size={16} aria-label="Favourite" className="fill-primary">
              <title>Favourite</title>
            </Heart>
          )}
          {row.watchlist && (
            <Bookmark
              size={16}
              aria-label={album ? "Listen later" : "Watchlist"}
              className="fill-foreground"
            >
              <title>{album ? "Listen later" : "Watchlist"}</title>
            </Bookmark>
          )}
          {title.average !== null && (
            <span className="text-xs font-semibold text-muted-foreground">
              Nerdo {title.average.toFixed(1)}
            </span>
          )}
          {review && row.reviewAudience && (
            <span className="text-xs font-semibold text-muted-foreground">
              Feed review · {audienceLabels[row.reviewAudience]}
            </span>
          )}
        </div>
      </div>
      {(note || review) && (
        <div className="col-span-full mt-2 min-w-0 space-y-2 leading-relaxed wrap-anywhere sm:col-start-2">
          {note && (
            <p className="border-l-2 border-foreground/20 pl-3 whitespace-pre-wrap">
              {note}
            </p>
          )}
          {review &&
            (spoiler || view !== "reviews" ? (
              <details>
                <summary className="min-h-11 w-fit cursor-pointer py-3 text-sm font-bold underline-offset-4 hover:underline">
                  {spoiler ? "Reveal spoiler review" : "Read my review"}
                </summary>
                <p className="whitespace-pre-wrap">{review}</p>
              </details>
            ) : (
              <p className="whitespace-pre-wrap">{review}</p>
            ))}
          {view === "reviews" && review && <ReviewHistory id={title.id} />}
        </div>
      )}
      {editing && (
        <EditItem
          {...props}
          close={() => setEditing(false)}
          returnFocus={() => edit.current?.focus()}
        />
      )}
    </li>
  );
}

function EditItem({
  row,
  view,
  collectionId,
  saved,
  close,
  returnFocus,
}: ItemProps & { close: () => void; returnFocus: () => void }) {
  const { title, diaryId } = row;
  const { send, pending, status } = useLibraryAction();
  const [entry, setEntry] = useState<LibraryEntry>(row);
  const id = title.id,
    album = title.kind === "album";
  const changed = useRef(false);
  function patch(fields: Partial<LibraryEntry>) {
    void send<UpdatedEntry>("", "PATCH", { id, ...fields }, (updated) => {
      setEntry(updated);
      changed.current = true;
    });
  }
  function dismiss() {
    if (pending) return;
    close();
    if (changed.current)
      saved(
        (view === "ratings" && entry.rating === null) ||
          (view === "reviews" && entry.review === null) ||
          (view === "watchlist" && !entry.watchlist) ||
          (view === "favourites" && !entry.favourite),
      );
  }
  return (
    <Sheet title={title.title} close={dismiss} returnFocus={returnFocus}>
      <Rating
        value={entry.rating}
        pending={pending}
        change={(rating) => patch({ rating })}
      />
      <fieldset className="min-w-0 text-sm" disabled={pending}>
        <div className="mb-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={entry.favourite ? "default" : "outline"}
            aria-pressed={entry.favourite}
            onClick={() => patch({ favourite: !entry.favourite })}
          >
            Favourite
          </Button>
          <Button
            size="sm"
            variant={entry.watchlist ? "default" : "outline"}
            aria-pressed={entry.watchlist}
            onClick={() => patch({ watchlist: !entry.watchlist })}
          >
            {album ? "Listen later" : "Watchlist"}
          </Button>
        </div>
        {status}
        <ActivityForms
          album={album}
          group={"edit-" + id}
          entry={entry}
          patch={patch}
          add={(fields, reset) =>
            void send(
              "/diary",
              "POST",
              { id, ...fields },
              () => {
                changed.current = true;
                reset();
              },
              "Added to diary",
            )
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-foreground/20 pt-3">
          {diaryId && (
            <Button
              size="sm"
              variant="ghost"
              className="px-1 text-destructive"
              onClick={() => {
                if (
                  confirm(
                    "Delete this diary entry? Other entries, ratings and reviews will stay.",
                  )
                )
                  void send("/diary", "DELETE", { id: diaryId }, () => {
                    close();
                    saved(true, "Diary entry deleted.");
                  });
              }}
            >
              Delete log
            </Button>
          )}
          {view === "collection" && (
            <Button
              size="sm"
              variant="ghost"
              className="px-1 text-destructive"
              onClick={() =>
                void send(
                  "/collections",
                  "PUT",
                  { id: collectionId, titleId: id, included: false },
                  () => {
                    close();
                    saved(true, "Removed from collection.");
                  },
                )
              }
            >
              Remove from collection
            </Button>
          )}
          <Button size="sm" className="ml-auto" onClick={dismiss}>
            Done
          </Button>
        </div>
      </fieldset>
    </Sheet>
  );
}
