import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { albumDestination, asViewer } from "@/lib/database";
import { historicalCovers } from "@/providers/cover-art-archive";

export type FavouriteRow = {
  id: string;
  kind: "movie" | "album" | "tv";
  title: string;
  poster: string | null;
};

export type ProfileFavourite = {
  id: string;
  title: string;
  cover: string | null;
};

export type ProfileFavouritesData = {
  films: ProfileFavourite[];
  shows?: ProfileFavourite[];
  albums: ProfileFavourite[];
};

// Select three of each category before limiting, not three from a mixed page.
// The owner predicate complements RLS, and UUID ties make results stable.
export function profileFavouriteRows(db: Prisma.TransactionClient) {
  return db.$queryRaw<FavouriteRow[]>`
    select id,kind,title,poster from (
      (
        select t.id,t.kind,t.title,t.poster,e.updated_at
        from public.library_entries e
        join public.catalog_titles t on t.id=e.title_id
        where e.user_id=auth.uid() and e.favourite and t.kind='movie'
        order by e.updated_at desc,t.id desc limit 3
      )
      union all
      (
        select t.id,t.kind,t.title,t.poster,e.updated_at
        from public.library_entries e
        join public.catalog_titles t on t.id=e.title_id
        where e.user_id=auth.uid() and e.favourite and t.kind='album'
        order by e.updated_at desc,t.id desc limit 3
      )
      union all
      (
        select t.id,t.kind,t.title,t.poster,e.updated_at
        from public.library_entries e
        join public.catalog_titles t on t.id=e.title_id
        where e.user_id=auth.uid() and e.favourite and t.kind='tv'
        order by e.updated_at desc,t.id desc limit 3
      )
    ) picked order by updated_at desc,id desc`;
}

export async function profileFavouritesFor(
  viewerId: string,
): Promise<ProfileFavouritesData> {
  const rows = await asViewer(viewerId, profileFavouriteRows);
  // Shared overviews retain the existing film/album consent boundary.
  const shows = rows
    .filter((row) => row.kind === "tv")
    .map(({ id, title, poster: cover }) => ({ id, title, cover }));
  return { ...(await resolveFavouriteRows(rows)), shows };
}

export async function resolveFavouriteRows(
  rows: FavouriteRow[],
): Promise<ProfileFavouritesData> {
  const films = rows
    .filter((row) => row.kind === "movie")
    .slice(0, 3)
    .map(({ id, title, poster: cover }) => ({ id, title, cover }));
  // Resolve only the at-most-three authorized exact local album UUIDs. MusicBrainz
  // groups already use historical CAA artwork. Apple-only editions must not
  // guess artwork or redirect to an unrelated group.
  const albums = await Promise.all(
    rows
      .filter((row) => row.kind === "album")
      .slice(0, 3)
      .map(async ({ id, title }) => {
        const target = await albumDestination(id).catch(() => undefined);
        const cover =
          target?.provider === "musicbrainz"
            ? (historicalCovers(target.id)[0]?.src ?? null)
            : null;
        return { id, title, cover };
      }),
  );
  return { films, albums };
}
