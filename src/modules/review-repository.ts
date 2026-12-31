import type { Prisma } from "@/generated/prisma/client";
export type RevisionPage = {
  items: { id: string; review: string; spoiler: boolean; replacedAt: string }[];
  more: boolean;
};

export async function revisions(
  db: Prisma.TransactionClient,
  id: string,
  page: number,
): Promise<RevisionPage> {
  // Preview remains readable until the separately approved migration lands.
  const [schema] = await db.$queryRaw<
    { ready: boolean }[]
  >`select to_regclass('public.review_revisions') is not null as ready`;
  if (!schema.ready) return { items: [], more: false };
  const rows = await db.$queryRaw<RevisionPage["items"]>`
 select id,review,spoiler,to_char(replaced_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "replacedAt"
 from public.review_revisions where user_id=auth.uid() and title_id=${id}::uuid
 order by replaced_at desc,id desc limit 11 offset ${(page - 1) * 10}`;
  return { items: rows.slice(0, 10), more: rows.length > 10 };
}
