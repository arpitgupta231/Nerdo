import { asViewer } from "@/lib/database";
import { ApiError } from "@/lib/api/http";
import type { Command, Feed, Query } from "./feed-contract";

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
      blocks: [],
      more: false,
    };
    if (!state.joined) return result;
    const member = q.member ?? null;
    result.people = await db.$queryRaw<
      Feed["people"]
    >`select m.id,m.handle, f.target is not null following,expression.mutual(m.id) mutual
 from expression.members m left join expression.follows f on f.target=m.id
 where (${member}::uuid is null or m.id=${member}::uuid) and strpos(m.handle,${q.q ?? ""})>0
 order by following desc,m.handle limit 20`;
    result.blocks = (
      await db.$queryRaw<
        { target: string }[]
      >`select target from expression.blocks order by target`
    ).map((b) => b.target);
    if (state.staff)
      result.reports = await db.$queryRaw<
        Feed["reports"]
      >`select id,reason,excerpt from expression.reports where decision is null order by created limit 20`;
    const rows = await db.$queryRaw<Feed["posts"]>`
 select p.id,p.body,p.author,p.audience,p.title_id,t.title,p.music_id,p.music_kind,m.handle,
 to_char(p.created at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') created,
 (select count(*)::int from expression.hearts where post=p.id) hearts,
 exists(select from expression.hearts where post=p.id and author=auth.uid()) liked,
 (select count(*)::int from expression.comments where post=p.id) "commentCount",
 (select coalesce(json_agg(c),'[]') from (select r.id,r.author,r.body,u.handle from expression.comments r join expression.members u on u.id=r.author where r.post=p.id order by r.created desc,r.id desc limit 30)c) comments
 from expression.posts p join expression.members m on m.id=p.author left join public.catalog_titles t on t.id=p.title_id
 where (${member}::uuid is null or p.author=${member}::uuid)
 and (${!q.following} or p.author=auth.uid() or exists(select from expression.follows where target=p.author))
 and (${q.before ?? null}::timestamptz is null or (p.created,p.id)<(${q.before ?? null}::timestamptz,${q.last ?? null}::uuid))
 order by p.created desc,p.id desc limit 11`;
    return { ...result, posts: rows.slice(0, 10), more: rows.length > 10 };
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
          const music = a && a.kind !== "title" ? a : null;
          return run`insert into expression.posts(body,audience,title_id,music_id,music_kind) select ${c.body},${c.audience},${title}::uuid,${music?.id ?? null}::uuid,${music?.kind ?? null} where ${title}::uuid is null or exists(select from public.catalog_titles where id=${title}::uuid and kind in ('movie','tv'))`;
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
