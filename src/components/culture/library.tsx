"use client";
import { useRef } from "react";
import { ChevronDown, LibraryBig, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { LibraryPage, Collection } from "@/modules/library-types";
import { Remote, useLibraryAction } from "./remote";
import { Meta, Pager, Poster } from "./title";

const emptyShelves: Record<string, [string, string]> = {
  diary: [
    "Start your viewing diary",
    "Open a movie or show and log a viewing. You can add a date and a private note.",
  ],
  watchlist: [
    "What’s next?",
    "Add a movie or show to your watchlist to save it for later.",
  ],
  favourites: [
    "Keep your favourites close",
    "Mark a movie or show as a favourite to see it here.",
  ],
  ratings: [
    "Give your first rating",
    "Choose a movie, show or album and rate it in half-star steps.",
  ],
  reviews: [
    "Write your first review",
    "Open a movie or show to write a private review. You can flag spoilers, too.",
  ],
  collection: [
    "This collection is empty",
    "Open a movie or show and select this collection to add it.",
  ],
};

function ShelfLoading() {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-2">
      <span className="sr-only">Loading your library…</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          aria-hidden
          className="flex gap-4 motion-safe:animate-pulse"
        >
          <div className="aspect-[2/3] w-20 rounded-lg bg-foreground/10" />
          <div className="flex-1 space-y-3 pt-2">
            <div className="h-4 w-24 rounded bg-foreground/10" />
            <div className="h-7 w-3/4 rounded bg-foreground/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
const views = [
  "diary",
  "watchlist",
  "favourites",
  "ratings",
  "reviews",
  "collections",
];
type LibraryProps = { view: string; collectionId: string; page: number };
export function Library({ view, collectionId, page }: LibraryProps) {
  return (
    <LibraryView
      key={view + ":" + collectionId}
      view={view}
      collectionId={collectionId}
      page={page}
    />
  );
}

function LibraryView({ view, collectionId, page }: LibraryProps) {
  const action = useLibraryAction();

  const tab =
    view === "collection"
      ? "collections"
      : views.includes(view)
        ? view
        : "diary";
  const current = view === "collection" ? view : tab;
  const query = (n: number) =>
    new URLSearchParams({
      view: current,
      page: String(n),
      ...(current === "collection" ? { collectionId } : {}),
    }).toString();
  const href = (n: number) => "/library?" + query(n);
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-5xl sm:text-7xl">
          My library<span className="text-primary">.</span>
        </h1>
        <Button asChild size="sm" className="max-sm:px-3">
          <Link href="/catalog">
            <Search aria-hidden className="max-[375px]:hidden" /> Find a title
          </Link>
        </Button>
      </div>
      <nav
        aria-label="My library"
        className="my-6 grid grid-cols-3 gap-1 rounded-xl bg-foreground/5 p-1 min-[720px]:grid-cols-6"
      >
        {views.map((v) => (
          <Link
            key={v}
            className="inline-flex min-h-11 items-center justify-center rounded-lg text-center text-xs font-bold text-muted-foreground capitalize hover:bg-foreground/5 hover:text-foreground aria-[current]:bg-foreground aria-[current]:text-background min-[375px]:text-sm wrap-anywhere"
            href={"/library?view=" + v}
            aria-current={tab === v ? "page" : undefined}
          >
            {v}
          </Link>
        ))}
      </nav>
      {current === "collections" ? (
        <CollectionPanel path={"library?" + query(page)} />
      ) : (
        <>
          {action.status}
          <Remote<LibraryPage>
            loading={<ShelfLoading />}
            path={"library?" + query(page)}
          >
            {(data, refresh) => (
              <Shelf
                data={data}
                href={href}
                view={current}
                collectionId={collectionId}
                send={action.send}
                pending={action.pending}
                refresh={refresh}
              />
            )}
          </Remote>
        </>
      )}
    </section>
  );
}

function CollectionPanel({ path }: { path: string }) {
  // Remote remounts its children on refresh. Keep announcements and the focus target outside it.
  const { send, pending, status } = useLibraryAction({
    customSuccessFocus: true,
  });
  const target = useRef<string | null>(null);
  return (
    <>
      {status}
      <Remote<LibraryPage> path={path}>
        {({ collections }, refresh) => (
          <Collections
            collections={collections}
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
  collections,
  refresh,
  send,
  pending,
  restoreFocus,
}: {
  collections: Collection[];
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
              <Link
                className="hover:underline"
                href={"/library?view=collection&collectionId=" + id}
              >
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
              </form>
            </details>
          </article>
        ))}
      </div>
    </fieldset>
  );
}

function Shelf({
  data: { items, collections, page, pages },
  view,
  collectionId,
  href,
  refresh,
  send,
  pending,
}: {
  data: LibraryPage;
  view: string;
  collectionId: string;
  href: (n: number) => string;
  refresh: () => void;
  send: ReturnType<typeof useLibraryAction>["send"];
  pending: boolean;
}) {
  const router = useRouter();
  const [heading, hint] = emptyShelves[view] ?? emptyShelves.diary;
  function removed() {
    if (items.length === 1 && page > 1) router.replace(href(page - 1));
    else refresh();
  }
  return (
    <>
      {view === "collection" && (
        <h2 className="mb-6 text-4xl wrap-anywhere max-sm:mb-8">
          {collections.find((c) => c.id === collectionId)?.name}
        </h2>
      )}
      {items.length === 0 && (
        <div className="mx-auto max-w-sm py-5 sm:py-8 text-center">
          <LibraryBig
            aria-hidden
            className="mx-auto mb-4 size-10 text-foreground"
            strokeWidth={1.5}
          />
          <h2 className="text-2xl text-balance sm:text-3xl">{heading}</h2>
          <p className="mt-3 mb-4 leading-relaxed text-muted-foreground">
            {hint}
          </p>
          <Link
            href="/catalog"
            className="inline-flex min-h-11 items-center font-bold underline decoration-primary decoration-2 underline-offset-4"
          >
            Browse Discover
          </Link>
        </div>
      )}
      <ul className="grid gap-x-10 gap-y-5 max-sm:gap-y-7 lg:grid-cols-2">
        {items.map(
          ({ title, review, spoiler, rating, note, date, diaryId }) => (
            <li
              key={diaryId ?? title.id}
              className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-3 border-b border-foreground/20 pb-6 sm:grid-cols-[7rem_1fr] sm:gap-5 sm:pb-6"
            >
              <Link
                aria-label={"Open " + title.title}
                prefetch={false}
                href={"/catalog/" + title.id}
              >
                <Poster title={title} />
              </Link>
              <div className="min-w-0 space-y-2 wrap-anywhere max-sm:space-y-3">
                {date && (
                  <time dateTime={date} className="text-sm font-bold">
                    {date}
                  </time>
                )}
                <h2 className="text-2xl">
                  <Link
                    className="hover:underline max-sm:-my-1.5 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center"
                    prefetch={false}
                    href={"/catalog/" + title.id}
                  >
                    {title.title}
                  </Link>
                </h2>
                <Meta title={title} labelAverage />
                {rating !== null && (
                  <p className="font-bold">My rating · {rating} / 5</p>
                )}
                {note && <p className="whitespace-pre-wrap">{note}</p>}
                {review &&
                  view === "reviews" &&
                  (spoiler ? (
                    <details className="group">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2 font-bold hover:bg-foreground/5 [&::-webkit-details-marker]:hidden">
                        Reveal spoiler review
                        <ChevronDown
                          aria-hidden
                          size={16}
                          className="shrink-0 transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <p className="whitespace-pre-wrap">{review}</p>
                    </details>
                  ) : (
                    <p className="whitespace-pre-wrap">{review}</p>
                  ))}
                {diaryId && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      if (confirm("Delete this diary entry?"))
                        void send(
                          "/diary",
                          "DELETE",
                          { id: diaryId },
                          removed,
                          "Diary entry deleted.",
                        );
                    }}
                  >
                    Delete log
                  </Button>
                )}
                {view === "collection" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      void send(
                        "/collections",
                        "PUT",
                        {
                          id: collectionId,
                          titleId: title.id,
                          included: false,
                        },
                        removed,
                        "Title removed from collection.",
                      )
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ),
        )}
      </ul>
      <Pager page={page} pages={pages} href={href} />
    </>
  );
}
