import "server-only";
import { asViewer } from "@/lib/database";
import { Prisma } from "@/generated/prisma/client";
import { reviewFields } from "./feed-repository";
import type {
  RelatedPostsData,
  RelatedPostsQuery,
} from "./related-posts-contract";

// RLS is the source of truth for all post audiences, community membership,
// opt-in, moderation and either direction of blocking. No private Library
// reviews, unverified aliases, or provider metadata are read here.
export function relatedPosts(me: string, query: RelatedPostsQuery) {
  return asViewer(me, async (db) => {
    const target =
      query.kind === "title"
        ? Prisma.sql`p.title_id=${query.id}::uuid`
        : query.kind === "itunes-album" || query.kind === "itunes-artist"
          ? Prisma.sql`p.music_kind=${query.kind === "itunes-album" ? "album" : "artist"} and p.itunes_id=${query.id}`
          : Prisma.sql`p.music_kind=${query.kind} and p.music_id=${query.id}::uuid`;
    const posts = await db.$queryRaw<RelatedPostsData["posts"]>`
      select p.id,p.author,m.handle,p.body,p.audience,${reviewFields},
        to_char(p.created at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') created
      from expression.posts p join expression.members m on m.id=p.author
      left join public.catalog_titles t on t.id=p.review_title_id
      where not p.hidden and ${target}
      order by p.created desc,p.id desc limit 10`;
    return { posts };
  });
}
