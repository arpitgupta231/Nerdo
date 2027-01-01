"use client";
import { useState } from "react";
import Link from "next/link";
import {
  PostDestinationPicker,
  canPostTo,
  type PostDestination,
} from "../audience";
import type { ReviewRoute } from "@/modules/feed-contract";
import {
  communityDirectory,
  type CommunityDirectory,
} from "@/modules/community-contract";
import { reviewLabel } from "@/lib/feed-participation";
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
  const preview = hover ?? value;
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
                  ((preview ?? 0) >= score ? "fill-primary" : "fill-surface")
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
          {preview === null ? (
            <span className="text-sm text-muted-foreground">
              <span className="sr-only">Unrated</span>
              <span aria-hidden className="pr-3">
                &ndash;
              </span>
            </span>
          ) : (
            <>
              {preview.toFixed(1)}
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
        <div className="mb-3 grid grid-cols-2 gap-2">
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
        <ActivityForms
          group={"library-" + id}
          entry={entry}
          patch={patch}
          add={(fields, reset) =>
            void send(
              "/diary",
              "POST",
              { id, ...fields },
              reset,
              "Added to diary",
            )
          }
        />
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
              className="ml-auto transition-transform group-open:rotate-180"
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

type ReviewFields = Pick<
  LibraryEntry,
  "review" | "spoiler" | "reviewAudience" | "reviewRepeat" | "canRepeat"
>;

function ReviewActions({
  entry,
  directory,
}: {
  entry: ReviewFields;
  directory?: CommunityDirectory;
}) {
  const [route, setRoute] = useState<PostDestination>(
    entry.reviewAudience ?? "",
  );
  const joined = directory?.joined ?? [];
  return (
    <>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {!entry.reviewAudience ? (
          <>
            Only you can see this review in your Library.{" "}
            {!entry.review && (
              <Link href="/feed" className="underline">
                Join Feed to post new reviews.
              </Link>
            )}
          </>
        ) : route === "private" ? (
          "This review is private. Choose a destination to share it."
        ) : route === "followers" ? (
          "Your followers can see this review and rating."
        ) : route === "mutuals" ? (
          "Only mutual followers can see this review and rating."
        ) : route === "members" ? (
          "All Feed members can see this review and rating."
        ) : (
          "Only eligible community members can see this review and rating."
        )}
      </p>
      {entry.reviewAudience && (
        <div className="flex flex-wrap items-center gap-2 py-1">
          <PostDestinationPicker
            review
            value={route}
            joined={joined}
            communityDirectory={directory?.items}
            change={setRoute}
          />
          <Button size="sm" type="submit" disabled={!canPostTo(route, joined)}>
            Post
          </Button>
        </div>
      )}
      <Button
        variant={entry.reviewAudience ? "ghost" : "default"}
        size="sm"
        type="submit"
        name="privateSave"
      >
        Save privately
      </Button>
    </>
  );
}

export function ActivityForms({
  group,
  entry,
  patch,
  add,
  album = false,
}: {
  group: string;
  entry: ReviewFields;
  patch: (
    input: ReviewFields & {
      previousReviewAudience?: ReviewRoute;
      repeatOn?: string | null;
    },
  ) => void;
  add: (fields: { date: string; note: string }, reset: () => void) => void;
  album?: boolean;
}) {
  const [directory, setDirectory] = useState<CommunityDirectory>();
  return (
    <>
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open || !entry.reviewAudience) return;
          void fetch("/api/v1/communities", { cache: "no-store" })
            .then((r) => r.json())
            .then((result) =>
              setDirectory(communityDirectory.parse(result.data)),
            )
            .catch(() => setDirectory(undefined));
        }}
        name={group}
        className="group border-t border-foreground/20 open:pb-3"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 font-bold [&::-webkit-details-marker]:hidden">
          <PenLine aria-hidden size={17} />
          <span className="min-w-0">
            {entry.review ? "My review" : "Write a review"}
            {entry.review && entry.reviewAudience && (
              <span className="block text-xs font-medium text-muted-foreground">
                {reviewLabel(entry.reviewAudience)}
              </span>
            )}
          </span>
          {entry.spoiler && (
            <span className="rounded-full bg-background px-2 py-0.5 text-xs font-semibold">
              Spoilers
            </span>
          )}
          <ChevronDown
            size={16}
            aria-hidden
            className="ml-auto transition-transform group-open:rotate-180"
          />
        </summary>
        <form
          key={
            String(entry.review) +
            entry.spoiler +
            entry.reviewAudience +
            entry.reviewRepeat
          }
          className="space-y-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const privateSave =
              (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
                "name",
              ) === "privateSave";
            const route = privateSave
              ? "private"
              : fields.get("reviewAudience");
            if (!route) return;
            patch({
              review: String(fields.get("review")).trim(),
              spoiler: fields.has("spoiler"),
              ...(entry.canRepeat &&
                fields.has("repeat") !== !!entry.reviewRepeat && {
                  repeatOn: fields.has("repeat") ? today() : null,
                }),
              ...(entry.review &&
                entry.reviewAudience && {
                  previousReviewAudience: entry.reviewAudience,
                }),
              reviewAudience: route as ReviewRoute,
            });
          }}
        >
          <label className="grid gap-1.5">
            My review
            <textarea
              className={fieldClass + " text-base sm:text-sm"}
              rows={3}
              required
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
          {entry.canRepeat && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                name="repeat"
                defaultChecked={entry.reviewRepeat}
              />
              <span>
                {album ? "Relistened" : "Rewatched"}
                <span className="block text-xs text-muted-foreground">
                  {entry.reviewRepeat
                    ? "Removing the label keeps your Diary entry."
                    : "Adds a new Diary entry for today."}
                </span>
              </span>
            </label>
          )}
          <ReviewActions entry={entry} directory={directory} />
          {entry.review && entry.reviewAudience && (
            <Link
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
              href="/profile?view=posts"
            >
              View in Posts
            </Link>
          )}
          {entry.review && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => {
                if (
                  confirm(
                    entry.reviewAudience
                      ? "Delete this review, its Feed post and all replies?"
                      : "Delete this review?",
                  )
                )
                  patch({ review: null, spoiler: false });
              }}
            >
              Delete
            </Button>
          )}
        </form>
      </details>
      <details
        name={group}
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
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
          Rating or reviewing creates your first entry automatically.{" "}
          {album
            ? "Log a separate listen below."
            : "Log a separate viewing below."}
        </p>
        <form
          className="space-y-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = new FormData(form);
            add(
              {
                date: String(fields.get("date")),
                note: String(fields.get("note")),
              },
              () => form.reset(),
            );
          }}
        >
          <label className="block">
            {album ? "Listened on" : "Watched on"}
            <Input
              name="date"
              type="date"
              className="text-base sm:text-sm"
              required
              max={today()}
              defaultValue={today()}
            />
          </label>
          <label className="block">
            Private note (optional)
            <textarea
              name="note"
              className={fieldClass + " text-base sm:text-sm"}
              maxLength={1000}
            />
          </label>
          <Button size="sm">{album ? "Log a listen" : "Log a watch"}</Button>
        </form>
      </details>
    </>
  );
}
