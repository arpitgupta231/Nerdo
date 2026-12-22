"use client";
import { useState } from "react";
import Link from "next/link";
import { Bookmark, Heart, Star } from "lucide-react";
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
  function patch(fields: Partial<LibraryEntry>) {
    void send<UpdatedEntry>("", "PATCH", { id, ...fields }, (updated) => {
      setEntry(updated);
      onUpdate(updated);
    });
  }
  return (
    <fieldset disabled={pending} className="mt-4 min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          className="px-3"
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
          className="px-3"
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
      <label className="block font-bold">
        My rating
        <span className="mt-1 flex items-center gap-2">
          <span aria-hidden className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <span className="relative" key={n}>
                <Star size={21} />
                <span
                  className="absolute inset-0 overflow-hidden"
                  style={{
                    width:
                      Math.max(0, Math.min(1, (entry.rating ?? 0) - n + 1)) *
                        100 +
                      "%",
                  }}
                >
                  <Star size={21} className="fill-primary" />
                </span>
              </span>
            ))}
          </span>
          <select
            className={fieldClass + " min-w-0 px-1 text-sm"}
            value={entry.rating ?? ""}
            onChange={(e) => patch({ rating: Number(e.target.value) || null })}
          >
            <option value="">No rating</option>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={(i + 1) / 2}>
                {(i + 1) / 2} / 5
              </option>
            ))}
          </select>
        </span>
      </label>
      <details className="border-t pt-3">
        <summary className="cursor-pointer font-bold">
          {entry.review
            ? entry.spoiler
              ? "Reveal spoiler review"
              : "Edit my review"
            : "Write a review"}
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
          <textarea
            className={fieldClass}
            rows={5}
            required
            aria-label="My review"
            name="review"
            defaultValue={entry.review ?? ""}
            maxLength={5000}
          />
          <label className="flex items-center gap-2">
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
      <details className="border-t pt-3">
        <summary className="cursor-pointer font-bold">Log a viewing</summary>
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
          <textarea
            name="note"
            className={fieldClass}
            maxLength={1000}
            aria-label="Diary note"
            placeholder="Private note (optional)"
          />
          <Button size="sm">Add to diary</Button>
        </form>
      </details>
      <details className="border-t pt-3">
        <summary className="cursor-pointer font-bold">
          Add to collections
        </summary>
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
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const name = String(new FormData(form).get("name")).trim();
            void send<{ id: string }>(
              "/collections",
              "POST",
              { name },
              ({ id }) => {
                setCollections([{ id, name, included: false }, ...collections]);
                form.reset();
              },
              "Created. Tick the collection to add this title.",
            );
          }}
        >
          <Input
            className="min-w-0"
            aria-label="New collection name"
            placeholder="New collection"
            maxLength={80}
            required
            name="name"
          />
          <Button size="sm">Create</Button>
        </form>
      </details>
      {status}
      <Link
        href="/library"
        className="inline-block font-bold underline underline-offset-4"
      >
        View my library
      </Link>
    </fieldset>
  );
}
