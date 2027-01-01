import { asViewer } from "@/lib/database";
import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/http";
import type { Command, Feed, Query } from "./feed-contract";
import type { Community } from "./discovery-contract";

// Both readers use the same post RLS and public catalogue metadata. Neither
// reads another member's Library, revision history or diary.
export const reviewFields = Prisma.sql`case when p.review_title_id is not null then
  json_build_object('kind',t.kind,'rating',p.review_rating,
    'repeat',coalesce((to_jsonb(p)->>'review_repeat')::boolean,false),'spoiler',p.review_spoiler,
    'date',t.date,'poster',t.poster,'artists',t.artists) end as review`;

// Check before calling a provider. The eventual write is independently protected by RLS.
export function participates(me: string, topic?: Community) {
  return asViewer(
    me,
    async (db) =>
      (
        await db.$queryRaw<
          { joined: boolean }[]
        >`select exists(select from expression.members where id=auth.uid())
          and (${topic ?? null}::text is null or exists(select from expression.community_joins
            where owner=auth.uid() and topic=${topic ?? null}::text)) joined`
      )[0].joined,
  );
}

export function timeline(me: string, q: Query) {
  return asViewer(me, async (db) => {
    const [state] = await db.$queryRaw<
      Pick<Feed, "joined" | "staff">[]
    >`select exists(select from expression.members where id=auth.uid()) joined,exists(select from expression.moderators) staff`;
    const result: Feed = {
      me,
      ...state,
      posts: [],
      people: [],
      reports: [],
      moreReports: false,
      blocks: [],
      more: false,
    };
    if (!state.joined) return result;
    if (q.community) {
      const [membership] = await db.$queryRaw<
        { joined: boolean }[]
      >`select exists(
        select from expression.community_joins where owner=auth.uid() and topic=${q.community}
      ) joined`;
      result.communityJoined = membership.joined;
      if (!membership.joined) return result;
    }
    const member = q.member ?? null;
    result.people = await db.$queryRaw<
      Feed["people"]
    >`select m.id,m.handle, f.target is not null following,expression.mutual(m.id) mutual
 from expression.members m left join expression.follows f on f.owner=auth.uid() and f.target=m.id
 where (${member}::uuid is null or m.id=${member}::uuid) and strpos(m.handle,${q.q ?? ""})>0
 order by following desc,m.handle limit 20`;
    result.blocks = (
      await db.$queryRaw<
        { target: string }[]
      >`select target from expression.blocks order by target`
    ).map((b) => b.target);
    if (state.staff) {
      const reports = await db.$queryRaw<
        Feed["reports"]
      >`select id,reason,excerpt from expression.reports where decision is null order by created,id limit 21`;
      result.reports = reports.slice(0, 20);
      result.moreReports = reports.length > 20;
    }
    const older = q.olderReply ?? null;
    // Explicit destinations and legacy tag-derived topic routing are resolved by the database.
    const topicFilter = q.community
      ? Prisma.sql`and p.audience='members' and (p.destination=${q.community} or
          (p.destination is null and coalesce(t.kind,p.music_kind)=${q.community}))
          and expression.in_community(${q.community},p.id)`
      : q.media
        ? Prisma.sql`and coalesce(t.kind,p.music_kind)=${q.media}`
        : Prisma.empty;
    const rows = await db.$queryRaw<
      Omit<Feed["posts"][number], "moreReplies">[]
    >`
 select p.id,p.body,p.author,p.audience,p.destination,p.title_id,t.title,p.music_id,p.itunes_id,p.music_kind,m.handle,
 ${reviewFields},
 (select json_build_object('slug',c.slug,'title',c.title) from expression.communities c
   where c.slug = case when p.destination is null then coalesce(t.kind,p.music_kind) else p.community_slug end
     and (p.destination is not null or expression.in_community(c.slug,p.id))) as community,
 to_char(p.created at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') created,
 (select count(*)::int from expression.hearts where post=p.id) hearts,
 exists(select from expression.hearts where post=p.id and author=auth.uid()) liked,
 (select count(*)::int from expression.comments where post=p.id) "commentCount",
 (select coalesce(json_agg(c),'[]') from (select r.id,r.author,r.body,u.handle from expression.comments r join expression.members u on u.id=r.author
  where r.post=p.id and (${older}::uuid is null or (r.created,r.id)<(select created,id from expression.comments where id=${older}::uuid))
  order by r.created desc,r.id desc limit 31)c) comments
 from expression.posts p join expression.members m on m.id=p.author
 left join public.catalog_titles t on t.id=coalesce(p.title_id,p.review_title_id)
 where (${older}::uuid is null or p.id=(select post from expression.comments where id=${older}::uuid))
 ${topicFilter}
 and (${member}::uuid is null or p.author=${member}::uuid)
 and (${!!member || !!older} or p.author<>auth.uid()
      or (${!q.following && !q.community} and p.review_title_id is not null
          and p.audience in ('members','mutuals','followers')
          and (p.destination='feed' or expression.in_community(p.destination,p.id))))
 and (${!q.following} or exists(select from expression.follows where owner=auth.uid() and target=p.author))
 and (${q.before ?? null}::timestamptz is null or (p.created,p.id)<(${q.before ?? null}::timestamptz,${q.last ?? null}::uuid))
 order by p.created desc,p.id desc limit 11`;
    return {
      ...result,
      posts: rows.slice(0, 10).map((p) => ({
        ...p,
        comments: p.comments.slice(0, 30),
        moreReplies: p.comments.length > 30,
      })),
      more: rows.length > 10,
    };
  });
}

export function writeFeed(me: string, c: Command) {
  return asViewer(me, async (db) => {
    const run = db.$executeRaw.bind(db);
    const id = "id" in c ? c.id : null;
    const changed = await (async () => {
      switch (c.action) {
        case "join":
          return run`insert into expression.members(handle) select username from public.profiles where id=auth.uid() on conflict do nothing`;
        case "leave":
          return run`delete from expression.members where id=auth.uid()`;
        case "follow":
          return run`insert into expression.follows(target) values(${id}::uuid) on conflict do nothing`;
        case "unfollow":
          return run`delete from expression.follows where target=${id}::uuid`;
        case "block":
          return run`insert into expression.blocks(target) select id from expression.members where id=${id}::uuid on conflict do nothing`;
        case "unblock":
          return run`delete from expression.blocks where target=${id}::uuid`;
        case "post": {
          const a = c.attachment;
          const title = a?.kind === "title" ? a.id : null;
          const music =
            a && (a.kind === "album" || a.kind === "artist") ? a : null;
          const store =
            a && (a.kind === "itunes-album" || a.kind === "itunes-artist")
              ? a
              : null;
          const musicKind = store
            ? store.kind === "itunes-album"
              ? "album"
              : "artist"
            : (music?.kind ?? null);
          return run`insert into expression.posts(body,audience,destination,title_id,music_id,itunes_id,music_kind) select ${c.body},${c.audience},${c.destination ?? "feed"},${title}::uuid,${music?.id ?? null}::uuid,${store?.id ?? null},${musicKind} where ${title}::uuid is null or exists(select from public.catalog_titles where id=${title}::uuid and kind in ('movie','tv'))`;
        }
        case "audience":
          return run`update expression.posts set audience=${c.audience} where id=${id}::uuid`;
        case "delete":
          return run`delete from expression.posts where id=${id}::uuid`;
        case "comment":
          return run`insert into expression.comments(post,body) values(${id}::uuid,${c.body})`;
        case "removeComment":
          return run`delete from expression.comments where id=${id}::uuid`;
        case "heart":
          return run`insert into expression.hearts(post) values(${id}::uuid) on conflict do nothing`;
        case "unheart":
          return run`delete from expression.hearts where post=${id}::uuid`;
        case "report":
          return run`insert into expression.reports(post,reason) values(${id}::uuid,${c.reason}) on conflict do nothing`;
        case "reportComment":
          return run`insert into expression.reports(comment_id,reason) values(${id}::uuid,${c.reason}) on conflict do nothing`;
        case "review":
          return run`update expression.reports set decision=${c.decision} where id=${id}::uuid and decision is null`;
      }
    })();
    if (!changed)
      throw new ApiError(
        409,
        "conflict",
        "Unavailable or already changed. Refresh and try again.",
      );
    return { ok: true };
  });
}
