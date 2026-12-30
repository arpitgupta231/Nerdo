"use client";
import { useState } from "react";
import {
  X,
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

export function Rating({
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
      className="@container -mx-2.5 flex min-w-0 flex-wrap items-center justify-between"
      aria-busy={pending}
    >
      <legend className="sr-only">My rating in half stars</legend>
      <div
        className="grid w-60 max-w-full grid-cols-10"
        onKeyDown={(event) => {
          setHover(null);
          if (pending && (event.key.startsWith("Arrow") || event.key === " "))
            event.preventDefault();
        }}
        onPointerLeave={() => setHover(null)}
      >
        {Array.from({ length: 10 }, (_, i) => {
          const score = (i + 1) / 2;
          return (
            <label
              key={score}
              className="relative flex h-11 cursor-pointer items-center overflow-hidden rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-focus"
              onPointerEnter={(e) => {
                if (!pending && e.pointerType === "mouse") setHover(score);
              }}
            >
              <input
                type="radio"
                name="rating"
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                checked={value === score}
                aria-disabled={pending}
                onMouseDown={(event) => {
                  if (pending) event.preventDefault();
                }}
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
                  "pointer-events-none absolute size-7 max-w-none " +
                  (i % 2 ? "-left-3.5 " : "-right-3.5 ") +
                  ((hover ?? value ?? 0) >= score
                    ? "fill-primary"
                    : "fill-surface")
                }
              />
            </label>
          );
        })}
      </div>
      <div className="ml-auto flex items-center justify-end gap-1">
        <span
          className="whitespace-nowrap font-display text-base @[310px]:text-lg font-bold tabular-nums"
          aria-live="polite"
        >
          {value === null ? (
            <span className="text-sm text-muted-foreground">
              <span className="sr-only">Unrated</span>
              <span aria-hidden className="pr-3">
                &ndash;
              </span>
            </span>
          ) : (
            <>
              {value.toFixed(1)}
              <span className="hidden text-xs text-muted-foreground @[324px]:inline">
                {" "}
                / 5
              </span>
            </>
          )}
        </span>
        {value !== null && (
          <button
            className="grid h-11 w-6 @[310px]:w-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-destructive"
            type="button"
            title="Clear rating"
            aria-label="Clear rating"
            disabled={pending}
            onClick={() => change(null)}
          >
            <X aria-hidden size={16} />
          </button>
        )}
      </div>{" "}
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
    <div className="min-w-0">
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
        <div className="my-3 grid grid-cols-2 gap-3 sm:mt-0 sm:gap-2">
          <Button
            size="sm"
            className="gap-1.5 px-1 text-xs shadow-none sm:text-sm [&_svg]:size-4"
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
            className="gap-1.5 px-1 text-xs shadow-none sm:text-sm [&_svg]:size-4"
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
        <div className="[&_p]:text-xs [&_p:not(:empty)]:pb-2">{status}</div>
        <details
          name={"library-" + id}
          className="group border-t border-foreground/20 open:pb-3"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 font-bold [&::-webkit-details-marker]:hidden">
            <PenLine aria-hidden size={17} />
            Review{" "}
            {entry.spoiler && (
              <span className="rounded-full bg-background px-2 py-0.5 text-xs font-semibold">
                Spoilers
              </span>
            )}
            <ChevronDown
              size={16}
              aria-hidden
              className="ml-auto group-open:rotate-180"
            />
          </summary>
          <form
            key={String(entry.review) + entry.spoiler}
            className="space-y-1.5"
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
                rows={3}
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
        <details
          name={"library-" + id}
          className="group border-t border-foreground/20 open:pb-3"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 font-bold [&::-webkit-details-marker]:hidden">
            <CalendarDays aria-hidden size={17} />
            Diary
            <ChevronDown
              size={16}
              aria-hidden
              className="ml-auto group-open:rotate-180"
            />
          </summary>
          <form
            className="space-y-1.5"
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
        <details
          name={"library-" + id}
          className="group border-t border-foreground/20 open:pb-3"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 font-bold [&::-webkit-details-marker]:hidden">
            <Layers aria-hidden size={17} />
            Collections{" "}
            <span className="text-xs text-muted-foreground">
              {collections.filter((c) => c.included).length}
            </span>
            <ChevronDown
              size={16}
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
    </div>
  );
}
