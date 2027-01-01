import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/http";
import type {
  Collection,
  LibraryEntry,
  LibraryPage,
  LibraryRow,
  UpdatedEntry,
} from "./library-types";
import type {
  EntryPatch,
  LibraryQuery,
  LogEntry,
  Membership,
} from "./library-validation";

type DB = Prisma.TransactionClient;
type Ref = { id: string };
const missing = () =>
  new ApiError(404, "not_found", "This library item was not found.");
async function one<T>(rows: Promise<T[]>) {
  const [item] = await rows;
  if (!item) throw missing();
  return item;
}
// Before the first review, show the proposed audience only to an active member.
// Once saved, the post is the sole source of audience and withdrawal state.
const newReviewAudience = Prisma.sql`case when exists(
  select from expression.members where id=auth.uid()
) then 'members' end`;
export async function initialReviewAudience(db: DB) {
  const row = await one(db.$queryRaw<Pick<LibraryEntry, "reviewAudience">[]>`
    select ${newReviewAudience} as "reviewAudience"`);
  return row.reviewAudience;
}
// Keep existing reads and edits available while the Preview awaits migration.
const repeatAvailable = Prisma.sql`to_regprocedure('expression.set_review_repeat(uuid,date,uuid)') is not null`;
const reviewState = Prisma.sql`
 (to_jsonb(e)->>'review_repeat_id' is not null) as "reviewRepeat",
 (${repeatAvailable} and exists(select from public.diary d
   where d.user_id=auth.uid() and d.title_id=t.id)) as "canRepeat",
 case when e.review is null then ${newReviewAudience}
 else (select case when p.audience='members' and p.destination<>'feed'
       then 'community:'||p.destination else p.audience end from expression.posts p
       where p.author=auth.uid() and p.review_title_id=t.id) end as "reviewAudience"`;
const state = Prisma.sql`e.rating,e.review,${reviewState},coalesce(e.spoiler,false) as spoiler,
 coalesce(e.favourite,false) as favourite,coalesce(e.watchlist,false) as watchlist`;

export function collections(db: DB, titleId: string | null = null) {
  return db.$queryRaw<Collection[]>`
 select c.id,c.name,exists(
   select 1 from public.collection_items i
   where i.collection_id=c.id and i.user_id=c.user_id and i.title_id=${titleId}::uuid
 ) as included from public.collections c
 where c.user_id=auth.uid() order by c.created_at desc,c.id desc`;
}
export function entry(db: DB, id: string) {
  return one(db.$queryRaw<LibraryEntry[]>`
 select ${state} from public.catalog_titles t
 left join public.library_entries e on e.title_id=t.id and e.user_id=auth.uid()
 where t.id=${id}::uuid`);
}

const PAGE_SIZE = 20;
const filters = {
  ratings: Prisma.sql`e.rating is not null`,
  reviews: Prisma.sql`e.review is not null`,
  watchlist: Prisma.sql`e.watchlist`,
  favourites: Prisma.sql`e.favourite`,
};

export async function list(
  db: DB,
  query: Exclude<LibraryQuery, Ref>,
): Promise<LibraryPage> {
  const { view, page } = query;
  const all = await collections(db);
  if (view === "collections")
    return {
      items: [],
      collections: all,
      total: all.length,
      page: 1,
      pages: 1,
    };
  if (view === "collection" && !all.some((c) => c.id === query.collectionId))
    throw missing();
  const history = view === "diary";
  const extra = history
    ? Prisma.sql`d.id as "diaryId",d.watched_on::text as date,d.note,
      to_char(d.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "loggedAt"`
    : Prisma.sql`null::uuid as "diaryId",null::text as date,null::text as note,null::text as "loggedAt"`;
  // Collapse repeated watches and collection memberships only on All titles.
  // Aggregate before joining catalogue data so repeats never duplicate covers.
  const source = history
    ? Prisma.sql`
 from public.diary d join public.catalog_titles t on t.id=d.title_id
 left join public.library_entries e on e.title_id=t.id and e.user_id=d.user_id
 where d.user_id=auth.uid()`
    : view === "all"
      ? Prisma.sql`
 from (
   select title_id,max(activity) as recent from (
     select title_id,updated_at as activity from public.library_entries
       where user_id=auth.uid() and (rating is not null or review is not null or favourite or watchlist)
     union all select title_id,created_at from public.diary where user_id=auth.uid()
     union all select title_id,created_at from public.collection_items where user_id=auth.uid()
   ) activity_rows group by title_id
 ) a join public.catalog_titles t on t.id=a.title_id
 left join public.library_entries e on e.title_id=t.id and e.user_id=auth.uid()
 where true`
      : view === "collection"
        ? Prisma.sql`
 from public.collection_items i join public.catalog_titles t on t.id=i.title_id
 left join public.library_entries e on e.title_id=t.id and e.user_id=i.user_id
 where i.user_id=auth.uid() and i.collection_id=${query.collectionId}::uuid`
        : Prisma.sql`
 from public.library_entries e join public.catalog_titles t on t.id=e.title_id
 where e.user_id=auth.uid() and ${filters[view]}`;
  const media = query.media
    ? Prisma.sql`and t.kind=${query.media}`
    : Prisma.empty;
  const direction =
    query.sort === "oldest" ? Prisma.sql`asc` : Prisma.sql`desc`;
  const activity =
    view === "collection"
      ? Prisma.sql`i.created_at`
      : view === "all"
        ? Prisma.sql`a.recent`
        : Prisma.sql`e.updated_at`;
  const chronological = history
    ? Prisma.sql`d.watched_on ${direction}, d.created_at ${direction}, d.id ${direction}`
    : Prisma.sql`${activity} ${direction}, t.id ${direction}`;
  const primary =
    query.sort === "highest"
      ? Prisma.sql`e.rating desc nulls last,`
      : query.sort === "lowest"
        ? Prisma.sql`e.rating asc nulls last,`
        : query.sort === "title"
          ? Prisma.sql`lower(t.title),`
          : Prisma.empty;
  const rows = await db.$queryRaw<(LibraryRow & { total: number })[]>`
 select ${state},${extra},count(*) over()::int as total,
 jsonb_build_object('id',t.id,'kind',t.kind,'title',t.title,'overview',t.overview,
 'poster',t.poster,'backdrop',t.backdrop,'date',t.date,'genres',t.genres,
 'directors',t.directors,'cast',t."cast",'average',t.average,'ratingCount',t.rating_count)
 || case when t.kind='album' then jsonb_build_object('artists',coalesce(to_jsonb(t)->'artists','[]'::jsonb)) else '{}'::jsonb end as title
 ${source} ${media} order by ${primary} ${chronological} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`;
  if (!rows.length && page > 1) throw missing();
  const total = rows[0]?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return {
    total,
    items: rows.map(
      ({
        title,
        rating,
        review,
        reviewAudience,
        canRepeat,
        reviewRepeat,
        spoiler,
        favourite,
        watchlist,
        diaryId,
        loggedAt,
        date,
        note,
      }) => ({
        title,
        rating,
        review,
        reviewAudience,
        canRepeat,
        reviewRepeat,
        spoiler,
        favourite,
        watchlist,
        diaryId,
        loggedAt,
        date,
        note,
      }),
    ),
    collections: all,
    page,
    pages,
  };
}

export async function updateEntry(
  db: DB,
  input: EntryPatch,
): Promise<UpdatedEntry> {
  // Patch only supplied fields on conflict, preserving concurrent independent changes.
  const changes: Prisma.Sql[] = [];
  if (input.rating !== undefined)
    changes.push(Prisma.sql`rating=excluded.rating`);
  if (input.review !== undefined)
    changes.push(Prisma.sql`review=excluded.review`);
  if (input.spoiler !== undefined || input.review === null)
    changes.push(Prisma.sql`spoiler=excluded.spoiler`);
  if (input.watchlist !== undefined)
    changes.push(Prisma.sql`watchlist=excluded.watchlist`);
  if (input.favourite !== undefined)
    changes.push(Prisma.sql`favourite=excluded.favourite`);
  // The trigger consumes this only on the transition from no review to text.
  // Scope it to this viewer transaction and clear it on an omitted audience.
  if (input.review) {
    const initial =
      input.previousReviewAudience || input.reviewAudience === "private"
        ? ""
        : (input.reviewAudience ?? "");
    await db.$queryRaw`select set_config('nerdo.review_audience',${initial},true)`;
  }
  // Check before the first-activity trigger can create an initial log.
  let priorLog: string | undefined;
  if (input.repeatOn !== undefined) {
    const [prior] = await db.$queryRaw<{ ready: boolean; id: string }[]>`
      select id,${repeatAvailable} as ready from public.diary
      where user_id=auth.uid() and title_id=${input.id}::uuid limit 1`;
    if (!prior?.ready)
      throw new ApiError(
        409,
        "conflict",
        "Reload your Diary before logging a repeat.",
      );
    priorLog = prior.id;
  }
  const updated = await one(db.$queryRaw<LibraryEntry[]>`
 insert into public.library_entries (user_id,title_id,rating,review,spoiler,favourite,watchlist)
 select auth.uid(),t.id,${input.rating ?? null}::float8,${input.review ?? null}::text,
 ${input.spoiler ?? false},${input.favourite ?? false},${input.watchlist ?? false}
 from public.catalog_titles t where t.id=${input.id}::uuid
 on conflict (user_id,title_id) do update set ${Prisma.join(changes)}
 returning rating,review,spoiler,favourite,watchlist`);
  // A linked edit must still match the audience the editor displayed. The
  // Library write and its trigger roll back together if the post changed.
  if (input.previousReviewAudience && input.reviewAudience) {
    const [result] = await db.$queryRaw<{ changed: boolean }[]>`
      select expression.route_review(${input.id}::uuid,
        ${input.previousReviewAudience},${input.reviewAudience}) as changed`;
    if (!result?.changed)
      throw new ApiError(
        409,
        "conflict",
        "The review audience changed. Reload before saving.",
      );
  }
  if (priorLog && input.repeatOn !== undefined) {
    const [result] = await db.$queryRaw<{ saved: boolean }[]>`
      select expression.set_review_repeat(${input.id}::uuid,${input.repeatOn}::date,${priorLog}::uuid) as saved`;
    if (!result?.saved)
      throw new ApiError(
        409,
        "conflict",
        "The review changed. Reload before saving.",
      );
  }
  // The upsert holds the (owner, title) lock until commit. The next statement
  // sees any prior writer's log, even when two first ratings race. Reuse manual
  // logs too. Diary reads join the current review/rating without copying either.
  const log =
    input.rating != null || input.review != null
      ? Prisma.sql`with ensure_log as (
       insert into public.diary(user_id,title_id,watched_on)
       select auth.uid(),${input.id}::uuid,(now() at time zone 'UTC')::date
       where not exists (select from public.diary
         where user_id=auth.uid() and title_id=${input.id}::uuid)
     )`
      : Prisma.empty;
  // Read the AFTER-trigger aggregate in the same round trip.
  const aggregate = await one(db.$queryRaw<
    Pick<
      UpdatedEntry,
      | "average"
      | "ratingCount"
      | "reviewAudience"
      | "canRepeat"
      | "reviewRepeat"
    >[]
  >`
    ${log} select t.average,t.rating_count as "ratingCount",${reviewState}
    from public.catalog_titles t join public.library_entries e on e.title_id=t.id
    where t.id=${input.id}::uuid and e.user_id=auth.uid()
  `);
  // Another tab can publish first. Never overwrite text across unrelated
  // groups or widen an existing audience when a new-review form is stale.
  if (
    input.reviewAudience &&
    input.reviewAudience !== aggregate.reviewAudience &&
    (input.reviewAudience.startsWith("community:") ||
      input.reviewAudience === "followers" ||
      (aggregate.reviewAudience &&
        (input.reviewAudience === "private" ||
          aggregate.reviewAudience === "members" ||
          aggregate.reviewAudience.startsWith("community:") ||
          aggregate.reviewAudience === "followers")))
  )
    throw new ApiError(
      409,
      "conflict",
      "The review audience changed. Reload before saving.",
    );
  return { ...updated, ...aggregate };
}

export function addLog(db: DB, { id, date, note }: LogEntry) {
  return one(db.$queryRaw<Ref[]>`
 insert into public.diary(user_id,title_id,watched_on,note)
 select auth.uid(),t.id,${date}::date,${note} from public.catalog_titles t where t.id=${id}::uuid returning id`);
}
export function removeLog(db: DB, { id }: Ref) {
  return one(
    db.$queryRaw<
      Ref[]
    >`delete from public.diary where id=${id}::uuid and user_id=auth.uid() returning id`,
  );
}
export function createCollection(db: DB, { name }: { name: string }) {
  return one(
    db.$queryRaw<
      Ref[]
    >`insert into public.collections(user_id,name) values(auth.uid(),${name}) returning id`,
  );
}
export function editCollection(db: DB, { id, name }: Ref & { name: string }) {
  return one(
    db.$queryRaw<
      Ref[]
    >`update public.collections set name=${name} where id=${id}::uuid and user_id=auth.uid() returning id`,
  );
}
export function removeCollection(db: DB, { id }: Ref) {
  return one(
    db.$queryRaw<
      Ref[]
    >`delete from public.collections where id=${id}::uuid and user_id=auth.uid() returning id`,
  );
}
export async function setMembership(
  db: DB,
  { id, titleId, included }: Membership,
) {
  await one(db.$queryRaw<Ref[]>`
 select c.id from public.collections c join public.catalog_titles t on t.id=${titleId}::uuid
 where c.id=${id}::uuid and c.user_id=auth.uid() for key share of c`);
  if (included)
    await db.$executeRaw`
 insert into public.collection_items(user_id,collection_id,title_id)
 values(auth.uid(),${id}::uuid,${titleId}::uuid) on conflict do nothing`;
  else
    await db.$executeRaw`delete from public.collection_items where user_id=auth.uid()
 and collection_id=${id}::uuid and title_id=${titleId}::uuid`;
  return { id };
}

export function albumRating(db: DB, id: string) {
  return one(db.$queryRaw<UpdatedEntry[]>`
 select ${state},t.average,t.rating_count as "ratingCount" from public.catalog_titles t
 left join public.library_entries e on e.title_id=t.id and e.user_id=auth.uid()
 where t.id=${id}::uuid and t.kind='album'`);
}
