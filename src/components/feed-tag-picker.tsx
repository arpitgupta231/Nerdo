"use client";
import { Popover } from "radix-ui";

import Link from "next/link";
import { Disc3, Mic2, Plus, Search, Tag, X } from "lucide-react";
import { useRef, useState } from "react";
import type { z } from "zod";
import { attachment } from "@/modules/feed-contract";
import type { Title } from "@/modules/culture-types";
import type { Community } from "@/modules/discovery-contract";
import type { MusicItem } from "@/modules/music-contract";
import { Remote } from "./culture/remote";
import { Poster } from "./culture/title";
import { accent, quietInk, paperField } from "./ui/editorial";
import { cn } from "@/lib/utils";

type Item = Title | MusicItem;
type Kind = Item["kind"];
export type FeedTag = {
  attachment: z.infer<typeof attachment>;
  item?: Item;
};
const filters = {
  movie: "Movies",
  tv: "TV shows",
  artist: "Artists",
  "release-group": "Albums",
};

export function catalog(kind: FeedTag["attachment"]["kind"], id: string) {
  return kind === "title"
    ? "/catalog/" + id
    : "/catalog/music/" + kind + "/" + id;
}

export function tagFor(item: Item, kind: Kind): FeedTag | undefined {
  if (item.kind !== kind) return;
  const result = attachment.safeParse({
    kind:
      kind === "artist"
        ? "artist"
        : kind === "release-group"
          ? "album"
          : "title",
    id: item.id,
  });
  if (result.success) return { attachment: result.data, item };
}

function Summary({ item }: { item: Item }) {
  const Icon = item.kind === "artist" ? Mic2 : Disc3;
  return (
    <>
      {"title" in item ? (
        <span className="w-10 shrink-0">
          <Poster title={item} />
        </span>
      ) : (
        <Icon
          aria-hidden
          className="size-10 shrink-0 rounded-full bg-primary p-2"
        />
      )}
      <span className="min-w-0 grow wrap-anywhere">
        <strong className="block font-display text-lg leading-tight">
          {"title" in item ? item.title : item.name}
        </strong>
        <span className="text-sm text-muted-foreground">
          {("title" in item
            ? [
                item.kind === "movie" ? "Movie" : "TV show",
                item.date?.slice(0, 4),
              ]
            : [
                item.kind === "artist" ? "Artist" : item.type || "Album",
                item.artistCredit,
                item.firstReleaseDate?.slice(0, 4),
                item.country,
                item.disambiguation,
              ]
          )
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
    </>
  );
}

export function tagSearchPath(kind: Kind, query: string) {
  const q = query.trim();
  if (kind === "artist" || kind === "release-group") {
    if (q.length < 2 || q.length > 100) return;
    return "music/catalog?" + new URLSearchParams({ kind, q });
  }
  if (!q || q.length > 120) return;
  return (
    "catalog?" + new URLSearchParams({ kind, section: "search", q, page: "1" })
  );
}

function TagSearch({
  choose,
  initialCommunity = "movie",
}: {
  choose: (tag: FeedTag) => void;
  initialCommunity?: Community;
}) {
  const [kind, setKind] = useState<Kind>(
    initialCommunity === "album" ? "release-group" : initialCommunity,
  );
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const music = kind === "artist" || kind === "release-group";
  const path = tagSearchPath(kind, query);
  const prompt = "Search " + filters[kind].toLowerCase();
  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Catalogue type"
        className="grid grid-cols-2 gap-1 min-[380px]:flex min-[380px]:flex-wrap"
      >
        {(Object.keys(filters) as Kind[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            className="min-h-11 cursor-pointer rounded-full border border-foreground/30 px-2 text-sm font-bold hover:border-foreground aria-pressed:bg-foreground aria-pressed:text-background sm:px-3"
            onClick={() => setKind(value)}
          >
            {filters[value]}
          </button>
        ))}
      </div>
      <form
        role="search"
        aria-label="Tag a post"
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <input
          type="search"

          aria-label={prompt}
          placeholder={prompt}
          maxLength={music ? 100 : 120}
          className={paperField}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSubmitted(false);
          }}
        />
        <button
          type="submit"
          className={cn(accent, "size-11 shrink-0 px-0")}
          disabled={!path}
          aria-label="Search catalogue"
        >
          <Search size={19} />
        </button>
      </form>
      {music && !path && (
        <p role="status" className="text-sm text-muted-foreground">
          Enter 2–100 characters to search MusicBrainz.
        </p>
      )}
      {submitted && path && (
        <Remote<{ items: Item[] }>
          path={path}
          loading={
            <p role="status" className="text-sm">
              Searching {filters[kind].toLowerCase()}…
            </p>
          }
        >
          {({ items }) => {
            const tags = items.flatMap((item) => tagFor(item, kind) ?? []);
            if (!tags.length)
              return (
                <p role="status" className="text-sm">
                  No matches. Try another spelling.
                </p>
              );
            return (
              <>
                <p role="status" className="text-sm text-muted-foreground">
                  {tags.length} {tags.length === 1 ? "result" : "results"} ·{" "}
                  {music ? "MusicBrainz" : "TMDB"}
                </p>
                <ul
                  aria-label="Tag results"
                  className="max-h-[min(32dvh,12rem)] divide-y divide-foreground/20 overflow-y-auto p-2"
                >
                  {tags.map((tag) => (
                    <li key={tag.attachment.id}>
                      <button
                        type="button"
                        onClick={() => choose(tag)}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-1 py-2.5 text-left hover:bg-foreground/5"
                      >
                        {tag.item && <Summary item={tag.item} />}
                        <Plus aria-hidden size={17} className="shrink-0" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            );
          }}
        </Remote>
      )}
    </div>
  );
}

export function FeedTagPicker({
  selected,
  change,
  disabled,
  initialCommunity,
}: {
  selected?: FeedTag;
  initialCommunity?: Community;
  change: (value?: FeedTag) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const control = useRef<HTMLButtonElement>(null);
  function update(tag?: FeedTag) {
    change(tag);
    setOpen(false);
    requestAnimationFrame(() => control.current?.focus());
  }
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="sr-only">
        Related title, artist or album (optional)
      </legend>
      {selected ? (
        <div className="flex items-center justify-between gap-3">
          <Link
            href={catalog(selected.attachment.kind, selected.attachment.id)}
            prefetch={false}
            className="flex min-h-11 min-w-0 items-center gap-3 text-sm font-bold hover:underline"
          >
            {selected.item ? (
              <Summary item={selected.item} />
            ) : (
              <>Linked {selected.attachment.kind} ↗</>
            )}
          </Link>
          <button
            type="button"
            ref={control}
            className={quietInk + " size-11 shrink-0"}
            aria-label="Remove tag"
            onClick={() => update()}
          >
            <X size={18} />
          </button>
        </div>
      ) : (
        <Popover.Root modal open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              ref={control}
              className={quietInk + " text-left"}
              aria-label="Tag a movie, TV show, artist or album"
            >
              <Tag size={17} aria-hidden /> Tag media
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              aria-label="Find media to tag"
              sideOffset={6}
              collisionPadding={10}
              align="start"
              className="z-[60] max-h-[min(70dvh,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-foreground/25 bg-background p-3 shadow-lg"
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement)
                  .querySelector("input")
                  ?.focus();
              }}
            >
              <div className="flex items-center justify-between">
                <strong>Tag media</strong>
                <Popover.Close
                  type="button"
                  aria-label="Close tag search"
                  className="grid size-11 place-items-center"
                >
                  <X size={17} />
                </Popover.Close>
              </div>
              <TagSearch choose={update} initialCommunity={initialCommunity} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </fieldset>
  );
}
