import Link from "next/link";
import { Clapperboard, Disc3, Plus, Tv } from "lucide-react";
import { quietInk } from "@/components/ui/editorial";
import { ProfileFavouriteCover } from "./profile-favourite-cover";
import {
  type ProfileFavourite,
  type ProfileFavouritesData,
  profileFavouritesFor,
} from "@/modules/profile-favourites";

const library = "/library?view=favourites";

function FavouriteShelf({
  kind = "movie",
  items,
  readOnly = false,
}: {
  kind?: "movie" | "tv" | "album";
  items: ProfileFavourite[];
  readOnly?: boolean;
}) {
  const album = kind === "album";
  const title = album
    ? "Favourite Albums"
    : kind === "tv"
      ? "Favourite TV Shows"
      : "Favourite Films";
  const heading = "favourite-" + kind;
  const discover = "/catalog?kind=" + (album ? "release-group" : kind);
  const singular = album ? "album" : kind === "tv" ? "TV show" : "film";
  const visible = items.slice(0, 3);
  const Icon = album ? Disc3 : kind === "tv" ? Tv : Clapperboard;

  return (
    <section className="min-w-0" aria-labelledby={heading}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 sm:mb-2">
        <h2 id={heading} className="font-display text-xl font-bold sm:text-2xl">
          {title}
        </h2>
        {!readOnly && visible.length > 0 && (
          <Link
            href={library + "&media=" + kind}
            prefetch={false}
            className={quietInk + " text-sm"}
          >
            View all
            <span className="sr-only">
              {" "}
              saved favourites in Library for {title}
            </span>
          </Link>
        )}
      </div>
      {readOnly && !visible.length && (
        <p className="text-sm text-muted-foreground">
          No favourites shared yet.
        </p>
      )}
      {!readOnly && !visible.length && (
        <Link
          href={discover}
          prefetch={false}
          className="group flex min-h-24 items-center gap-3 rounded-xl border border-dashed border-foreground/30 p-4 text-sm font-bold transition-colors hover:border-foreground/60 hover:bg-foreground/5"
        >
          <Icon aria-hidden className="size-7 shrink-0 fill-primary text-ink" />
          Find a favourite {singular}
          <Plus aria-hidden className="ml-auto size-5 shrink-0" />
        </Link>
      )}
      {visible.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:gap-4">
          {visible.map(({ id, title, cover }) => (
            <li className="min-w-0" key={id}>
              <Link
                href={"/catalog/" + id}
                prefetch={false}
                aria-label={"Open " + title}
                className="group block min-w-0 rounded-lg"
              >
                <ProfileFavouriteCover
                  key={cover ?? ""}
                  cover={cover}
                  album={album}
                />
                <span
                  title={title}
                  className="mt-2 block min-h-8 line-clamp-2 text-xs leading-snug font-semibold wrap-anywhere group-hover:underline sm:text-sm"
                >
                  {title}
                </span>
              </Link>
            </li>
          ))}
          {!readOnly &&
            Array.from({ length: 3 - visible.length }, (_, i) => (
              <li key={"empty-" + i} className="min-w-0">
                <Link
                  href={discover}
                  prefetch={false}
                  aria-label={"Find a favourite " + singular}
                  className="group block min-w-0 rounded-lg"
                >
                  <span
                    className={
                      "grid place-items-center rounded-lg border border-dashed border-foreground/25 text-muted-foreground transition-colors group-hover:border-foreground group-hover:text-foreground " +
                      (album ? "aspect-square" : "aspect-[2/3]")
                    }
                  >
                    <Plus className="size-6" aria-hidden />
                  </span>
                  <span className="mt-2 block min-h-8 text-center text-xs leading-snug text-muted-foreground group-hover:underline sm:text-sm">
                    Add {singular}
                  </span>
                </Link>
              </li>
            ))}
        </ul>
      )}
      {album && visible.some(({ cover }) => cover) && (
        <p className="mt-2 text-xs text-muted-foreground">
          Album covers · Cover Art Archive (representative releases)
        </p>
      )}
    </section>
  );
}

export function FavouriteShelves({
  films,
  shows,
  albums,
  readOnly = false,
}: ProfileFavouritesData & { readOnly?: boolean }) {
  return (
    <div
      className={
        "grid gap-6 border-b border-foreground/20 py-6 md:grid-cols-2 md:gap-x-8 " +
        (shows && !readOnly ? "lg:grid-cols-3" : "")
      }
    >
      <FavouriteShelf items={films} readOnly={readOnly} />
      {!readOnly && shows && <FavouriteShelf kind="tv" items={shows} />}
      <FavouriteShelf kind="album" items={albums} readOnly={readOnly} />
      {!readOnly && (
        <p className="text-sm leading-relaxed text-muted-foreground md:col-span-full">
          Each shelf shows your three most recently updated favourites.{" "}
          <Link
            href={library}
            prefetch={false}
            className="font-semibold underline underline-offset-4 max-sm:flex max-sm:min-h-11 max-sm:w-fit max-sm:items-center"
          >
            Manage in Library
          </Link>
        </p>
      )}
    </div>
  );
}

export function ProfileFavouritesLoading() {
  return (
    <div
      role="status"
      className="grid gap-6 border-b border-foreground/20 py-6 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3"
    >
      <span className="sr-only">Loading your favourites…</span>
      {["films", "shows", "albums"].map((kind) => (
        <div
          key={kind}
          aria-hidden
          className="space-y-3 motion-safe:animate-pulse"
        >
          <div className="h-6 w-44 rounded bg-foreground/10" />
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={
                  "rounded-lg bg-foreground/10 " +
                  (kind !== "albums" ? "aspect-[2/3]" : "aspect-square")
                }
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Only mounted from the verified owner's Profile Overview; unavailable optional
// shelves must not prevent account controls or the rest of Profile rendering.
export async function ProfileFavourites({ viewerId }: { viewerId: string }) {
  let data: ProfileFavouritesData;
  try {
    data = await profileFavouritesFor(viewerId);
  } catch {
    return (
      <section className="border-b border-foreground/20 py-6">
        <h2 className="text-xl">Your favourites</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Your favourites couldn’t load right now.
        </p>
        <Link href={library} prefetch={false} className={quietInk}>
          Open your Library
        </Link>
      </section>
    );
  }
  return <FavouriteShelves {...data} />;
}
