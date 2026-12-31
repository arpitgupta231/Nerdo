"use client";
import { useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  ChevronDown,
  LibraryBig,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LibraryPage, Collection } from "@/modules/library-types";
import { Remote, useLibraryAction } from "./remote";
import { Pager } from "./title";
import { LibraryItem } from "./library-item";

const emptyShelves: Record<string, [string, string]> = {
  all: [
    "Make this library yours",
    "Save, rate or review a movie, TV show or album to see it here.",
  ],
  diary: [
    "Start your diary",
    "A rating or review adds your first entry. Log a rewatch or another listen whenever you like.",
  ],
  watchlist: ["What’s next?", "Save a movie, TV show or album for later."],
  favourites: [
    "Keep your favourites close",
    "Mark a movie, TV show or album as a favourite to see it here.",
  ],
  ratings: [
    "Give your first rating",
    "Rate a movie, TV show or album in half-star steps.",
  ],
  reviews: [
    "Write your first review",
    "Open a movie, TV show or album to write a private review. You can flag spoilers, too.",
  ],
  collection: [
    "No titles here yet",
    "Open a title to add it to this collection.",
  ],
};
const mediaTabs = [
  ["", "All"],
  ["movie", "Movies"],
  ["tv", "TV shows"],
  ["album", "Albums"],
] as const;
const sorts = [
  ["recent", "Most recent"],
  ["oldest", "Oldest first"],
  ["highest", "Highest rated"],
  ["lowest", "Lowest rated"],
  ["title", "Title A–Z"],
] as const;
const views = [
  "all",
  "diary",
  "ratings",
  "reviews",
  "watchlist",
  "favourites",
  "collections",
];
type LibraryProps = {
  view: string;
  collectionId: string;
  page: number;
  media?: string;
  sort?: string;
};

function ShelfLoading({ album }: { album: boolean }) {
  return (
    <div role="status" className="divide-y divide-foreground/15">
      <span className="sr-only">Loading your library…</span>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          aria-hidden
          className="flex items-start gap-4 py-4 motion-safe:animate-pulse"
        >
          <div
            className={
              "w-20 rounded-lg bg-foreground/10 " +
              (album ? "aspect-square" : "aspect-[2/3]")
            }
          />
          <div className="flex-1 space-y-3 pt-2">
            <div className="h-3 w-24 rounded bg-foreground/10" />
            <div className="h-6 w-3/4 rounded bg-foreground/10" />
            <div className="h-3 w-2/5 rounded bg-foreground/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Library(props: LibraryProps) {
  const { view, collectionId, page } = props;
  const tab =
    view === "collection" ? "collections" : views.includes(view) ? view : "all";
  const current = view === "collection" ? view : tab;
  const media = mediaTabs.find(([key]) => key === props.media)?.[0] ?? "";
  const sort = sorts.find(([key]) => key === props.sort)?.[0] ?? "recent";
  const discover = media
    ? "/catalog?kind=" + (media === "album" ? "release-group" : media)
    : "/catalog";
  function query({
    v = current,
    id = collectionId,
    kind = media,
    order = sort,
    n = 1,
  }: {
    v?: string;
    id?: string;
    kind?: string;
    order?: string;
    n?: number;
  } = {}) {
    return new URLSearchParams({
      view: v,
      ...(v === "collection" ? { collectionId: id } : {}),
      ...(kind ? { media: kind } : {}),
      ...(order !== "recent" ? { sort: order } : {}),
      ...(n > 1 ? { page: String(n) } : {}),
    }).toString();
  }
  const path = "library?" + query({ n: page });
  const href = (n: number) => "/library?" + query({ n });
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-5xl sm:text-7xl">
          My library<span className="text-primary">.</span>
        </h1>
        <Button asChild size="sm" className="max-sm:px-3">
          <Link href={discover}>
            <Search aria-hidden className="max-[375px]:hidden" /> Find a title
          </Link>
        </Button>
      </div>
      <nav
        aria-label="Media type"
        className="mt-4 grid grid-cols-4 border-b border-foreground/20 sm:mt-6"
      >
        {mediaTabs.map(([kind, label]) => (
          <Link
            key={kind}
            href={"/library?" + query({ kind })}
            aria-current={kind === media ? "true" : undefined}
            scroll={false}
            prefetch={false}
            className="inline-flex min-h-12 items-center justify-center border-b-[3px] border-transparent pt-[3px] text-center text-sm font-bold text-muted-foreground hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground sm:text-base"
          >
            {label}
          </Link>
        ))}
      </nav>
      <nav
        aria-label="My library"
        className="mt-3 grid grid-cols-12 gap-1 rounded-xl bg-foreground/5 p-1 min-[760px]:grid-cols-7"
      >
        {views.map((v, index) => (
          <Link
            key={v}
            className={
              "inline-flex min-h-11 items-center justify-center rounded-lg px-1.5 text-center text-xs font-bold text-muted-foreground hover:bg-foreground/5 hover:text-foreground aria-[current]:bg-foreground aria-[current]:text-background min-[375px]:text-sm wrap-anywhere min-[760px]:col-span-1 " +
              (index < 4 ? "col-span-3" : "col-span-4")
            }
            href={"/library?" + query({ v })}
            aria-current={tab === v ? "page" : undefined}
            scroll={false}
            prefetch={false}
          >
            {v === "all"
              ? "All titles"
              : v === "watchlist" && media === "album"
                ? "Listen later"
                : v[0].toUpperCase() + v.slice(1)}
          </Link>
        ))}
      </nav>
      {current === "collections" ? (
        <div className="mt-6">
          <CollectionPanel
            path={path}
            collectionHref={(id) =>
              "/library?" + query({ v: "collection", id })
            }
          />
        </div>
      ) : (
        <ShelfPanel
          path={path}
          href={href}
          view={current}
          tab={tab}
          media={media}
          sort={sort}
          sortHref={(order) => "/library?" + query({ order })}
          discover={discover}
          collectionId={collectionId}
          returnHref={
            "/library?" +
            query({ v: current === "collection" ? "collections" : current })
          }
        />
      )}
    </section>
  );
}

function ShelfPanel({
  path,
  href,
  view,
  tab,
  media,
  sort,
  sortHref,
  discover,
  collectionId,
  returnHref,
}: {
  path: string;
  href: (n: number) => string;
  view: string;
  tab: string;
  media: string;
  sort: string;
  sortHref: (order: string) => string;
  discover: string;
  collectionId: string;
  returnHref: string;
}) {
  const [notice, setNotice] = useState<{ path: string; text: string } | null>(
    null,
  );
  const currentNotice = notice?.path === path ? notice.text : "";
  return (
    <>
      <p
        role="status"
        className="mt-2 min-h-[1.25rem] text-sm font-semibold text-muted-foreground empty:mt-0 empty:min-h-0"
      >
        {currentNotice}
      </p>
      <Remote<LibraryPage>
        loading={<ShelfLoading album={media === "album"} />}
        path={path}
        missing={
          <Link
            className="inline-flex min-h-11 items-center font-bold underline"
            href={returnHref}
          >
            Return to {tab === "all" ? "all titles" : tab}
          </Link>
        }
      >
        {(data, refresh) => (
          <Shelf
            data={data}
            href={href}
            view={view}
            media={media}
            sort={sort}
            sortHref={sortHref}
            discover={discover}
            collectionId={collectionId}
            refresh={refresh}
            announce={(text) => setNotice({ path, text })}
          />
        )}
      </Remote>
    </>
  );
}

function CollectionPanel({
  path,
  collectionHref,
}: {
  path: string;
  collectionHref: (id: string) => string;
}) {
  // Remote remounts its children on refresh. Keep announcements and the focus target outside it.
  const { send, pending, status } = useLibraryAction({
    customSuccessFocus: true,
  });
  const target = useRef<string | null>(null);
  return (
    <>
      {status}
      <Remote<LibraryPage>
        path={path}
        loading={
          <div
            role="status"
            className="grid gap-5 pt-4 sm:grid-cols-2 lg:grid-cols-3 motion-safe:animate-pulse"
          >
            <span className="sr-only">Loading collections…</span>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                aria-hidden
                className="h-28 border-t border-foreground/20 py-5"
              >
                <div className="h-7 w-2/3 rounded bg-foreground/10" />
                <div className="mt-5 h-5 w-24 rounded bg-foreground/10" />
              </div>
            ))}
          </div>
        }
      >
        {({ collections }, refresh) => (
          <Collections
            collections={collections}
            collectionHref={collectionHref}
            send={send}
            pending={pending}
            refresh={(id) => {
              target.current = id ?? "";
              refresh();
            }}
            restoreFocus={(element) => {
              if (!element || target.current === null) return;
              const id = target.current;
              target.current = null;
              if (document.activeElement !== document.body) return;
              const summary = id
                ? element.querySelector<HTMLElement>(
                    `summary[data-collection="${CSS.escape(id)}"]`,
                  )
                : null;
              (summary ?? element.querySelector("input"))?.focus();
            }}
          />
        )}
      </Remote>
    </>
  );
}

function Collections({
  collectionHref,
  collections,
  refresh,
  send,
  pending,
  restoreFocus,
}: {
  collections: Collection[];
  collectionHref: (id: string) => string;
  refresh: (id?: string) => void;
  send: ReturnType<typeof useLibraryAction>["send"];
  pending: boolean;
  restoreFocus: (element: HTMLFieldSetElement | null) => void;
}) {
  return (
    <fieldset
      ref={restoreFocus}
      disabled={pending}
      className="min-w-0 space-y-5 max-sm:space-y-7"
    >
      <form
        className="flex max-w-lg flex-col gap-2 max-sm:gap-y-3 min-[390px]:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void send(
            "/collections",
            "POST",
            { name: new FormData(e.currentTarget).get("name") },
            () => refresh(),
          );
        }}
      >
        <Input
          className="min-w-0"
          aria-label="Collection name"
          name="name"
          placeholder="Name a new collection"
          maxLength={80}
          required
        />
        <Button>Create</Button>
      </form>
      {!collections.length && (
        <p>
          No collections yet. Create one above, then add titles from Discover.
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {collections.map(({ id, name }) => (
          <article className="border-t border-foreground/25 py-5" key={id}>
            <h2 className="text-3xl wrap-anywhere">
              <Link className="hover:underline" href={collectionHref(id)}>
                {name} ↗
              </Link>
            </h2>
            <details className="group mt-4">
              <summary
                data-collection={id}
                className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 py-2 font-bold hover:bg-foreground/5 [&::-webkit-details-marker]:hidden"
              >
                <span>
                  Manage<span className="sr-only"> {name}</span>
                </span>
                <ChevronDown
                  aria-hidden
                  size={16}
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <form
                className="mt-2 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(
                    "/collections",
                    "PATCH",
                    { id, name: new FormData(e.currentTarget).get("name") },
                    () => refresh(id),
                  );
                }}
              >
                <Input
                  name="name"
                  aria-label={`New name for ${name}`}
                  defaultValue={name}
                  maxLength={80}
                  required
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm">
                    Rename<span className="sr-only"> {name}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive underline underline-offset-4"
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this collection? Your ratings and diary will stay.",
                        )
                      )
                        void send("/collections", "DELETE", { id }, () =>
                          refresh(),
                        );
                    }}
                  >
                    Delete<span className="sr-only"> {name}</span>
                  </Button>
                </div>
              </form>
            </details>
          </article>
        ))}
      </div>
    </fieldset>
  );
}

function Shelf({
  data: { items, collections, page, pages, total },
  view,
  collectionId,
  href,
  refresh,
  announce,
  sort,
  sortHref,
  media,
  discover,
}: {
  data: LibraryPage;
  view: string;
  collectionId: string;
  href: (n: number) => string;
  refresh: () => void;
  announce: (message: string) => void;
  sort: string;
  sortHref: (order: string) => string;
  media: string;
  discover: string;
}) {
  const router = useRouter();
  const [heading, hint] = emptyShelves[view] ?? emptyShelves.all;
  const unit =
    view === "diary"
      ? total === 1
        ? "entry"
        : "entries"
      : total === 1
        ? "title"
        : "titles";
  const collection = collections.find((c) => c.id === collectionId);
  return (
    <>
      {view === "collection" && (
        <div className="mt-4 space-y-1">
          <Link
            href="/library?view=collections"
            prefetch={false}
            className="inline-flex min-h-11 items-center text-sm font-bold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            ← Collections
          </Link>
          <h2 className="text-3xl wrap-anywhere">
            {collection?.name ?? "Collection"}
          </h2>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 border-b border-foreground/20 py-1">
        <p
          role="status"
          className="text-sm font-semibold text-muted-foreground tabular-nums"
        >
          {total} {unit}
        </p>
        <label className="flex min-w-0 items-center gap-2 rounded-lg border border-transparent px-2 font-bold transition-colors hover:border-foreground/20 hover:bg-foreground/5">
          <ArrowDownWideNarrow size={16} aria-hidden />
          <span className="sr-only">Sort by</span>
          <select
            className="min-h-11 min-w-0 cursor-pointer bg-transparent text-sm"
            value={sort}
            onChange={(event) =>
              router.push(sortHref(event.currentTarget.value), {
                scroll: false,
              })
            }
          >
            {sorts.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {items.length === 0 && (
        <div className="mx-auto max-w-sm py-8 text-center">
          <LibraryBig
            aria-hidden
            className="mx-auto mb-4 size-10"
            strokeWidth={1.5}
          />
          <h2 className="text-2xl text-balance sm:text-3xl">{heading}</h2>
          <p className="mt-3 mb-4 leading-relaxed text-muted-foreground">
            {hint}
          </p>
          <Link
            href={discover}
            className="inline-flex min-h-11 items-center font-bold underline decoration-primary decoration-2 underline-offset-4"
          >
            Browse{" "}
            {mediaTabs.find(([key]) => key === media && key)?.[1] ?? "Discover"}
          </Link>
        </div>
      )}
      <ul className="divide-y divide-foreground/20">
        {items.map((row) => (
          <LibraryItem
            key={row.diaryId ?? row.title.id}
            row={row}
            view={view}
            collectionId={collectionId}
            saved={(removed, message) => {
              if (message) announce(message);
              if (removed && items.length === 1 && page > 1)
                router.replace(href(page - 1));
              else refresh();
            }}
          />
        ))}
      </ul>
      <Pager page={page} pages={pages} href={href} />
    </>
  );
}
