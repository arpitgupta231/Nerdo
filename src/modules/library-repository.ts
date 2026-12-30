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
const state = Prisma.sql`e.rating,e.review,coalesce(e.spoiler,false) as spoiler,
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
    return { items: [], collections: all, page: 1, pages: 1 };
  if (view === "collection" && !all.some((c) => c.id === query.collectionId))
    throw missing();
  const history = view === "diary";
  const extra = history
    ? Prisma.sql`d.id as "diaryId",d.watched_on::text as date,d.note`
    : Prisma.sql`null::uuid as "diaryId",null::text as date,null::text as note`;
  const source = history
    ? Prisma.sql`
 from public.diary d join public.catalog_titles t on t.id=d.title_id
 left join public.library_entries e on e.title_id=t.id and e.user_id=d.user_id
 where d.user_id=auth.uid() order by d.watched_on desc,d.created_at desc,d.id desc`
    : view === "collection"
      ? Prisma.sql`
 from public.collection_items i join public.catalog_titles t on t.id=i.title_id
 left join public.library_entries e on e.title_id=t.id and e.user_id=i.user_id
 where i.user_id=auth.uid() and i.collection_id=${query.collectionId}::uuid
 order by i.created_at desc,i.title_id desc`
      : Prisma.sql`
 from public.library_entries e join public.catalog_titles t on t.id=e.title_id
 where e.user_id=auth.uid() and ${filters[view]}
 order by e.updated_at desc,e.title_id desc`;
  const rows = await db.$queryRaw<(LibraryRow & { total: number })[]>`
 select ${state},${extra},count(*) over()::int as total,
 jsonb_build_object('id',t.id,'kind',t.kind,'title',t.title,'overview',t.overview,
 'poster',t.poster,'backdrop',t.backdrop,'date',t.date,'genres',t.genres,
 'directors',t.directors,'cast',t."cast",'average',t.average,'ratingCount',t.rating_count) as title
 ${source} limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`;
  if (!rows.length && page > 1) throw missing();
  const pages = Math.max(1, Math.ceil((rows[0]?.total ?? 0) / PAGE_SIZE));
  return {
    items: rows.map(
      ({
        title,
        rating,
        review,
        spoiler,
        favourite,
        watchlist,
        diaryId,
        date,
        note,
      }) => ({
        title,
        rating,
        review,
        spoiler,
        favourite,
        watchlist,
        diaryId,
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
  const updated = await one(db.$queryRaw<LibraryEntry[]>`
 insert into public.library_entries (user_id,title_id,rating,review,spoiler,favourite,watchlist)
 select auth.uid(),t.id,${input.rating ?? null}::float8,${input.review ?? null}::text,
 ${input.spoiler ?? false},${input.favourite ?? false},${input.watchlist ?? false}
 from public.catalog_titles t where t.id=${input.id}::uuid
 on conflict (user_id,title_id) do update set ${Prisma.join(changes)}
 returning rating,review,spoiler,favourite,watchlist`);
  // The aggregate is maintained by an AFTER trigger, so read it after the upsert.
  const aggregate = await one(db.$queryRaw<
    Pick<UpdatedEntry, "average" | "ratingCount">[]
  >`
    select average,rating_count as "ratingCount" from public.catalog_titles where id=${input.id}::uuid
  `);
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
  return one(db.$queryRaw<
    Pick<UpdatedEntry, "rating" | "favourite" | "average" | "ratingCount">[]
  >`
 select e.rating,coalesce(e.favourite,false) as favourite,t.average,t.rating_count as "ratingCount" from public.catalog_titles t
 left join public.library_entries e on e.title_id=t.id and e.user_id=auth.uid()
 where t.id=${id}::uuid and t.kind='album'`);
}
