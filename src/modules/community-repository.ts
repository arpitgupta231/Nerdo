import { asViewer } from "@/lib/database";
import type { CommunityDirectory, CommunityRecord } from "./community-contract";

// Member-profile-only metadata. Membership rows remain owner-only under RLS.
// Searching is bounded and literal; '%' or '_' are not SQL wildcard operators.
export function communityRegistryFor(
  me: string,
  q = "",
): Promise<CommunityDirectory> {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return asViewer(me, async (db) => {
    const [state] = await db.$queryRaw<
      {
        participating: boolean;
        joined: string[];
      }[]
    >`
      select exists(select from expression.members where id=auth.uid()) participating,
        array(select topic from expression.community_joins
          where owner=auth.uid() order by topic) joined`;
    const items = await db.$queryRaw<CommunityRecord[]>`
      select id,slug,title,description,rules,media_kind "mediaKind",
        to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') "createdAt",
        to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') "updatedAt"
      from expression.communities c
      where not exists (
        select from jsonb_array_elements_text(${JSON.stringify(terms)}::jsonb) t(term)
        where strpos(lower(c.slug || ' ' || c.title || ' ' || c.description), t.term) = 0
      )
      order by exists(select from expression.community_joins j
        where j.owner=auth.uid() and j.topic=c.slug) desc, lower(title), slug
      limit 200`;
    return { ...state, items };
  });
}

export function communityBySlug(
  me: string,
  slug: string,
): Promise<CommunityRecord | null> {
  return asViewer(me, async (db) => {
    const [item] = await db.$queryRaw<CommunityRecord[]>`
      select id,slug,title,description,rules,media_kind "mediaKind",
        to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') "createdAt",
        to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') "updatedAt"
      from expression.communities where slug=${slug}`;
    return item ?? null;
  });
}
