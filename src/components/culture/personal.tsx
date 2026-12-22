"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Heart,
  Star,
  PenLine,
  CalendarDays,
  Layers,
  ChevronDown,
} from "lucide-react";
import type {
  LibraryEntry,
  LibraryDetail,
  UpdatedEntry,
} from "@/modules/library-types";
import { Button } from "@/components/ui/button";
import { Input, fieldClass } from "@/components/ui/input";
import { useLibraryAction } from "./remote";

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function Rating({
  value,
  change,
  pending,
}: {
  value: number | null;
  change: (value: number | null) => void;
  pending: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <fieldset
      className="min-w-0 rounded-2xl bg-background px-2 pb-3"
      aria-busy={pending}
    >
      <legend className="sr-only">My rating in half stars</legend>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-1 px-1 text-sm font-bold">
        <span>My rating</span>
        <span className="tabular-nums">
          {value === null ? "Unrated" : value.toFixed(1) + " / 5"}
        </span>
        {value !== null && (
          <button
            type="button"
            disabled={pending}
            className="min-h-11 cursor-pointer underline underline-offset-4"
            onClick={() => change(null)}
          >
            Clear
          </button>
        )}
      </div>
      <div
        className="mx-auto grid max-w-72 grid-cols-10"
        onKeyDown={() => setHover(null)}
        onPointerLeave={() => setHover(null)}
      >
        {Array.from({ length: 10 }, (_, i) => {
          const score = (i + 1) / 2;
          return (
            <label
              key={score}
              className="relative flex h-12 cursor-pointer items-center overflow-hidden rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-blue-700"
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setHover(score);
              }}
            >
              <input
                type="radio"
                name="rating"
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                checked={value === score}
                aria-disabled={pending}
                aria-label={score + " out of 5 stars"}
                value={score}
                onChange={() => {
                  if (!pending) change(score);
                }}
              />
              <Star
                aria-hidden
                strokeWidth={1.6}
                className={
                  "pointer-events-none absolute h-full w-[180%] " +
                  (i % 2 ? "right-[10%] " : "left-[10%] ") +
                  ((hover ?? value ?? 0) >= score
                    ? "fill-primary"
                    : "fill-white")
                }
              />
            </label>
          );
        })}
      </div>
      <p className="mt-1 text-center text-xs font-semibold text-muted-foreground">
        Choose a half or full star to save
      </p>
    </fieldset>
  );
}

export function Personal({
  initial,
  id,
  onUpdate,
}: {
  initial: LibraryDetail;
  id: string;
  onUpdate: (entry: UpdatedEntry) => void;
}) {
  const [entry, setEntry] = useState(initial.entry);
  const [collections, setCollections] = useState(initial.collections);
  const { send, pending, status } = useLibraryAction();
  function patch(fields: Partial<LibraryEntry>, success = "Saved") {
    void send<UpdatedEntry>(
      "",
      "PATCH",
      { id, ...fields },
      (updated) => {
        setEntry(updated);
        onUpdate(updated);
      },
      success,
    );
  }
  return (
    <div className="mt-4 min-w-0">
      <Rating
        value={entry.rating}
        pending={pending}
        change={(rating) =>
          patch({ rating }, rating === null ? "Rating cleared" : "Rating saved")
        }
      />
      <fieldset disabled={pending} className="mt-4 min-w-0">
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            className="gap-1 px-1 text-xs sm:text-sm"
            variant={entry.favourite ? "default" : "outline"}
            aria-pressed={entry.favourite}
            onClick={() => patch({ favourite: !entry.favourite })}
          >
            <Heart
              aria-hidden
              className={entry.favourite ? "fill-current" : ""}
            />
            Favourite
          </Button>
          <Button
            size="sm"
            className="gap-1 px-1 text-xs sm:text-sm"
            variant={entry.watchlist ? "default" : "outline"}
            aria-pressed={entry.watchlist}
            onClick={() => patch({ watchlist: !entry.watchlist })}
          >
            <Bookmark
              aria-hidden
              className={entry.watchlist ? "fill-current" : ""}
            />
            Watchlist
          </Button>
        </div>
        <div className="flex min-h-8 items-center">{status}</div>
        <details className="group border-t pb-1 open:pb-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 font-bold [&::-webkit-details-marker]:hidden">
            <PenLine aria-hidden size={19} />
            {entry.review
              ? entry.spoiler
                ? "Reveal spoiler review"
                : "Edit my review"
              : "Review"}
            <ChevronDown
              size={18}
              aria-hidden
              className="ml-auto group-open:rotate-180"
            />
          </summary>
          <form
            key={String(entry.review) + entry.spoiler}
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              patch({
                review: String(fields.get("review")).trim(),
                spoiler: fields.has("spoiler"),
              });
            }}
          >
            <label className="block">
              My review
              <textarea
                className={fieldClass}
                rows={5}
                required
                aria-label="My review"
                name="review"
                defaultValue={entry.review ?? ""}
                maxLength={5000}
              />
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                name="spoiler"
                defaultChecked={entry.spoiler}
              />
              Contains spoilers
            </label>
            <Button size="sm">Save review</Button>
            {entry.review && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => {
                  if (confirm("Delete this review?"))
                    patch({ review: null, spoiler: false });
                }}
              >
                Delete
              </Button>
            )}
          </form>
        </details>
        <details className="group border-t pb-1 open:pb-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 font-bold [&::-webkit-details-marker]:hidden">
            <CalendarDays aria-hidden size={19} />
            Diary
            <ChevronDown
              size={18}
              aria-hidden
              className="ml-auto group-open:rotate-180"
            />
          </summary>
          <form
            className="mt-3 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const fields = new FormData(form);
              void send(
                "/diary",
                "POST",
                { id, date: fields.get("date"), note: fields.get("note") },
                () => form.reset(),
                "Added to diary",
              );
            }}
          >
            <label className="block">
              Watched on
              <Input
                name="date"
                type="date"
                required
                max={today()}
                defaultValue={today()}
              />
            </label>
            <label className="block">
              Private note (optional)
              <textarea name="note" className={fieldClass} maxLength={1000} />
            </label>
            <Button size="sm">Add to diary</Button>
          </form>
        </details>
        <details className="group border-t pb-1 open:pb-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 font-bold [&::-webkit-details-marker]:hidden">
            <Layers aria-hidden size={19} />
            Collections ({collections.filter((c) => c.included).length})
            <ChevronDown
              size={18}
              aria-hidden
              className="ml-auto group-open:rotate-180"
            />
          </summary>
          {!collections.length && (
            <p className="text-sm">Create your first collection below.</p>
          )}
          {collections.map((c) => (
            <label
              key={c.id}
              className="flex min-h-11 items-center gap-3 wrap-anywhere"
            >
              <input
                type="checkbox"
                checked={c.included}
                onChange={() =>
                  void send(
                    "/collections",
                    "PUT",
                    { id: c.id, titleId: id, included: !c.included },
                    () =>
                      setCollections(
                        collections.map((item) =>
                          item === c ? { ...c, included: !c.included } : item,
                        ),
                      ),
                  )
                }
              />
              {c.name}
            </label>
          ))}
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const name = String(new FormData(form).get("name")).trim();
              void send<{ id: string }>(
                "/collections",
                "POST",
                { name },
                ({ id }) => {
                  setCollections([
                    { id, name, included: false },
                    ...collections,
                  ]);
                  form.reset();
                },
                "Created. Tick the collection to add this title.",
              );
            }}
          >
            <Input
              className="min-w-0 flex-1 basis-32"
              aria-label="New collection name"
              placeholder="New collection"
              maxLength={80}
              required
              name="name"
            />
            <Button size="sm">Create</Button>
          </form>
        </details>
      </fieldset>
      <Link
        href="/library"
        className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
      >
        View my library
      </Link>
    </div>
  );
}
