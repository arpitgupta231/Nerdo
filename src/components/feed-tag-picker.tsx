"use client";

import Link from "next/link";
import { Disc3, Mic2, Plus, Search, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { z } from "zod";
import { attachment } from "@/modules/feed-contract";
import type { Title } from "@/modules/culture-types";
import type { MediaKind } from "@/modules/discovery-contract";
import type { MusicItem } from "@/modules/music-contract";
import type { ITunesItem } from "@/modules/itunes-contract";
import { albumFacts } from "./culture/music-results";
import { Remote } from "./culture/remote";
import { Poster } from "./culture/title";
import { quietInk, paperField } from "./ui/editorial";
import { cn } from "@/lib/utils";

type Item = Title | MusicItem | ITunesItem;
type Kind = Title["kind"] | MusicItem["kind"];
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
  if (kind === "title") return "/catalog/" + id;
  if (kind === "itunes-album" || kind === "itunes-artist")
    return "/catalog/music/itunes/" + kind.slice(7) + "/" + id;
  return "/catalog/music/" + kind + "/" + id;
}

export function tagKindLabel(kind: FeedTag["attachment"]["kind"]) {
  return kind === "itunes-album"
    ? "album"
    : kind === "itunes-artist"
      ? "artist"
      : kind;
}

export function tagFor(item: Item, kind: Kind): FeedTag | undefined {
  if ("provider" in item && item.provider === "itunes") {
    if (item.kind !== (kind === "release-group" ? "album" : kind)) return;
    const result = attachment.safeParse({
      kind: item.kind === "album" ? "itunes-album" : "itunes-artist",
      id: item.id,
    });
    if (result.success) return { attachment: result.data, item };
    return;
  }
  // Legacy tagged drafts still render their exact MusicBrainz references.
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
        <span className="w-7 shrink-0">
          <Poster title={item} />
        </span>
      ) : (
        <Icon
          aria-hidden
          className="size-8 shrink-0 rounded-full bg-primary p-1.5 text-primary-foreground"
        />
      )}
      <span className="min-w-0 grow wrap-anywhere">
        <strong className="block truncate font-display text-base leading-tight">
          {"title" in item ? item.title : item.name}
        </strong>
        <span className="block truncate text-xs text-muted-foreground">
          {("title" in item
            ? [
                item.kind === "movie" ? "Movie" : "TV show",
                item.date?.slice(0, 4),
              ]
            : item.provider === "itunes"
              ? item.kind === "artist"
                ? ["Artist", item.genre]
                : ["Album", item.artistCredit, albumFacts(item)]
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
    return (
      "music/itunes?" +
      new URLSearchParams({
        kind: kind === "release-group" ? "album" : kind,
        q,
      })
    );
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
  initialCommunity?: MediaKind;
}) {
  const [kind, setKind] = useState<Kind>(
    initialCommunity === "album" ? "release-group" : initialCommunity,
  );
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [ready, setReady] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const music = kind === "artist" || kind === "release-group";
  const prompt = "Search " + filters[kind].toLowerCase();
  const path = tagSearchPath(kind, query);
  const expanded = !!path && open;
  useEffect(() => {
    if (!expanded) return;
    const timer = setTimeout(() => setReady(path), 350);
    return () => clearTimeout(timer);
  }, [expanded, path]);

  // The native top layer escapes the scrolling sheet without moving its controls.
  useLayoutEffect(() => {
    const box = list.current,
      field = input.current;
    if (!expanded || !box || !field) return;
    const viewport = window.visualViewport;
    function position() {
      if (!field || !box) return;
      const rect = field.getBoundingClientRect();
      const bottom =
        (viewport?.height ?? innerHeight) + (viewport?.offsetTop ?? 0);
      const viewportTop = viewport?.offsetTop ?? 0;
      const below = Math.max(0, bottom - rect.bottom - 18);
      const above = Math.max(0, rect.top - viewportTop - 18);
      const preferAbove = below < 120 && above > below;
      const height = Math.min(240, preferAbove ? above : below);
      const top = preferAbove ? rect.top - height - 8 : rect.bottom + 8;
      Object.assign(box.style, {
        left: rect.left + "px",
        top: top + "px",
        width: rect.width + "px",
        maxHeight: height + "px",
      });
    }
    position();
    box.showPopover();
    function dismiss(event: Event) {
      if (
        event.target instanceof Node &&
        field?.closest('[role="dialog"]')?.contains(event.target) &&
        !box?.contains(event.target) &&
        event.target !== field
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [expanded]);
  function show() {
    setActive(-1);
    setOpen(true);
  }
  const loading = (
    <p role="status" className="p-3 text-sm">
      Searching {filters[kind].toLowerCase()}...
    </p>
  );
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label="Catalogue type"
        className="grid grid-cols-2 gap-0.5 rounded-xl bg-foreground/5 p-0.5 sm:grid-cols-4"
      >
        {(Object.keys(filters) as Kind[]).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={kind === value}
            className="min-h-11 cursor-pointer rounded-lg text-xs font-bold hover:bg-foreground/10 aria-pressed:bg-foreground aria-pressed:text-background sm:text-sm"
            onClick={() => {
              if (value !== kind) setReady("");
              setKind(value);
              show();
              input.current?.focus();
            }}
          >
            {filters[value]}
          </button>
        ))}
      </div>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-3 left-3"
          size={18}
          aria-hidden
        />
        <input
          ref={input}
          role="combobox"
          type="search"
          autoComplete="off"
          aria-label={prompt}
          placeholder={prompt}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
          aria-activedescendant={
            expanded && active >= 0 ? id + "-" + active : undefined
          }
          maxLength={music ? 100 : 120}
          className={cn(paperField, "pl-10")}
          value={query}
          onClick={show}
          onChange={(e) => {
            if (tagSearchPath(kind, e.target.value) !== path) setReady("");
            setQuery(e.target.value);
            show();
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            const options =
              list.current?.querySelectorAll<HTMLElement>('[role="option"]');
            if (e.key === "Enter") {
              e.preventDefault();
              if (expanded && active >= 0) options?.[active]?.click();
              else if (path) {
                setOpen(true);
                setReady(path);
              }
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!expanded) {
                show();
                return;
              }
              if (!options?.length) return;
              const next =
                e.key === "ArrowDown"
                  ? (active + 1) % options.length
                  : active <= 0
                    ? options.length - 1
                    : active - 1;
              setActive(next);
              options[next].scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      {music && query.trim() && !path && (
        <p role="status" className="text-xs">
          Enter 2 to 100 characters to search.
        </p>
      )}
      {expanded && (
        <div
          data-tag-results=""
          popover="manual"
          ref={list}
          onToggle={(event) => {
            if (event.newState === "closed") {
              setOpen(false);
              input.current?.focus();
            }
          }}
          className="fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-xl border border-foreground/25 bg-surface p-2 text-foreground shadow-lg"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div id={id} role="listbox" aria-label="Tag suggestions">
            {ready !== path ? (
              loading
            ) : (
              <Remote<{ items: Item[] }> path={path} loading={loading}>
                {({ items }) => {
                  const tags = items.flatMap(
                    (item) => tagFor(item, kind) ?? [],
                  );
                  if (!tags.length)
                    return (
                      <p className="p-3 text-sm" role="status">
                        No matches. Try another spelling.
                      </p>
                    );
                  return (
                    <>
                      <p
                        className="mb-1 border-b border-foreground/10 px-2 pt-1 pb-2 text-xs text-muted-foreground"
                        role="status"
                      >
                        {tags.length} {tags.length === 1 ? "result" : "results"}{" "}
                        &middot; {music ? "iTunes" : "TMDB"}
                      </p>
                      {tags.map((tag, i) => (
                        <div
                          key={tag.attachment.id}
                          id={id + "-" + i}
                          role="option"
                          aria-selected={active === i}
                          className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-foreground/5 aria-selected:bg-primary/20"
                          onClick={() => choose(tag)}
                        >
                          {tag.item && <Summary item={tag.item} />}
                          <Plus size={16} aria-hidden className="shrink-0" />
                        </div>
                      ))}
                    </>
                  );
                }}
              </Remote>
            )}
          </div>
        </div>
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
  initialCommunity?: MediaKind;
  change: (value?: FeedTag) => void;
  disabled: boolean;
}) {
  const control = useRef<HTMLFieldSetElement>(null);
  function update(tag?: FeedTag) {
    change(tag);
    requestAnimationFrame(() =>
      control.current
        ?.querySelector<HTMLElement>(tag ? "button" : "input")
        ?.focus(),
    );
  }
  return (
    <fieldset ref={control} className="min-w-0" disabled={disabled}>
      <legend className="mb-2 text-sm font-bold">
        Media tag{" "}
        <span className="font-medium text-muted-foreground">(optional)</span>
      </legend>
      {selected ? (
        <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-foreground/20 bg-foreground/5 pl-2">
          <Link
            href={catalog(selected.attachment.kind, selected.attachment.id)}
            prefetch={false}
            className="flex min-h-11 min-w-0 items-center gap-3 text-sm font-bold hover:underline"
          >
            {selected.item ? (
              <Summary item={selected.item} />
            ) : (
              <>Linked {tagKindLabel(selected.attachment.kind)} ↗</>
            )}
          </Link>
          <button
            type="button"

            className={quietInk + " size-11 shrink-0"}
            aria-label="Remove tag"
            onClick={() => update()}
          >
            <X size={18} />
          </button>
        </div>
      ) : (
        <TagSearch
          key={initialCommunity ?? "all"}
          initialCommunity={initialCommunity}
          choose={update}
        />
      )}
    </fieldset>
  );
}
