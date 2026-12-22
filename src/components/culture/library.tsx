"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LibraryPage, Collection } from "@/modules/library-types";
import { Remote, useLibraryAction } from "./remote";
import { Meta, Pager, Poster, pill } from "./title";

const views = [
  "diary",
  "watchlist",
  "favourites",
  "ratings",
  "reviews",
  "collections",
];
export function Library({
  view,
  collectionId,
  page,
}: {
  view: string;
  collectionId: string;
  page: number;
}) {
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
        <Button asChild>
          <Link href="/catalog">Find a title</Link>
        </Button>
      </div>
      <nav
        aria-label="My library"
        className="my-6 flex flex-wrap gap-1 border-y border-foreground/30 py-3"
      >
        {views.map((v) => (
          <Link
            key={v}
            className={pill + " capitalize"}
            href={"/library?view=" + v}
            aria-current={tab === v ? "page" : undefined}
          >
            {v}
          </Link>
        ))}
      </nav>
      <Remote<LibraryPage> path={"library?" + query(page)}>
        {(data, refresh) =>
          current === "collections" ? (
            <Collections collections={data.collections} refresh={refresh} />
          ) : (
            <Shelf
              data={data}
              href={href}
              view={current}
              collectionId={collectionId}
              refresh={refresh}
            />
          )
        }
      </Remote>
    </section>
  );
}

function Collections({
  collections,
  refresh,
}: {
  collections: Collection[];
  refresh: () => void;
}) {
  const { send, pending, status } = useLibraryAction();
  return (
    <fieldset disabled={pending} className="min-w-0 space-y-5">
      <form
        className="flex max-w-lg gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(
            "/collections",
            "POST",
            { name: new FormData(e.currentTarget).get("name") },
            refresh,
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
      {status}
      {!collections.length && (
        <p>
          No collections yet. Create one above, then add titles from Discover.
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map(({ id, name }) => (
          <article
            className="rounded-2xl border-2 bg-white p-5 shadow-[4px_4px_0_var(--foreground)]"
            key={id}
          >
            <h2 className="text-3xl wrap-anywhere">
              <Link
                className="hover:underline"
                href={"/library?view=collection&collectionId=" + id}
              >
                {name} ↗
              </Link>
            </h2>
            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-2 font-bold">
                Manage
              </summary>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(
                    "/collections",
                    "PATCH",
                    { id, name: new FormData(e.currentTarget).get("name") },
                    refresh,
                  );
                }}
              >
                <Input
                  name="name"
                  aria-label="New name"
                  defaultValue={name}
                  maxLength={80}
                  required
                />
                <Button size="sm">Rename</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    if (
                      confirm(
                        "Delete this collection? Your ratings and diary will stay.",
                      )
                    )
                      void send("/collections", "DELETE", { id }, refresh);
                  }}
                >
                  Delete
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
}: {
  data: LibraryPage;
  view: string;
  collectionId: string;
  href: (n: number) => string;
  refresh: () => void;
}) {
  const { send, pending, status } = useLibraryAction();
  const router = useRouter();
  function removed() {
    if (items.length === 1 && page > 1) router.replace(href(page - 1));
    else refresh();
  }
  return (
    <>
      {view === "collection" && (
        <h2 className="mb-6 text-4xl wrap-anywhere">
          {collections.find((c) => c.id === collectionId)?.name}
        </h2>
      )}
      {items.length === 0 && (
        <p className="py-10 text-center">
          Nothing here yet.{" "}
          <Link href="/catalog" className="font-bold underline">
            Find a title
          </Link>{" "}
          to add it to your library.
        </p>
      )}
      {status}
      <ul className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
        {items.map(
          ({ title, review, spoiler, rating, note, date, diaryId }) => (
            <li
              key={diaryId ?? title.id}
              className="grid grid-cols-[5.5rem_1fr] items-start gap-5 border-b border-foreground/20 pb-6 sm:grid-cols-[7rem_1fr]"
            >
              <Link
                aria-label={"Open " + title.title}
                href={"/catalog/" + title.id}
              >
                <Poster title={title} />
              </Link>
              <div className="min-w-0 space-y-2 wrap-anywhere">
                {date && (
                  <time dateTime={date} className="text-sm font-bold">
                    {date}
                  </time>
                )}
                <h2 className="text-2xl">
                  <Link
                    className="hover:underline"
                    href={"/catalog/" + title.id}
                  >
                    {title.title}
                  </Link>
                </h2>
                <Meta title={title} />
                {rating !== null && (
                  <p className="font-bold">My rating · {rating} / 5</p>
                )}
                {note && <p className="whitespace-pre-wrap">{note}</p>}
                {review &&
                  view === "reviews" &&
                  (spoiler ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer font-bold">
                        Reveal spoiler review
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
                        void send("/diary", "DELETE", { id: diaryId }, removed);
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
