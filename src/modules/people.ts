import { asViewer } from "@/lib/database";
import type {
  ConnectionView,
  MemberConnections,
  MemberProfile,
  PeopleSearch,
  Person,
} from "./people-contract";

// Use the member-scoped transaction and expression directory RLS, including
// bidirectional blocks. Do not read public.profiles or private account data.
export function searchPeople(me: string, q: string): Promise<PeopleSearch> {
  return asViewer(me, async (db) => {
    const [state] = await db.$queryRaw<
      { participating: boolean }[]
    >`select exists(select from expression.members where id=auth.uid()) participating`;
    if (!state.participating) return { participating: false, people: [] };
    const people = await db.$queryRaw<Person[]>`
      select m.id,m.handle, f.target is not null following, expression.mutual(m.id) mutual
      from expression.members m
      left join expression.follows f on f.owner=auth.uid() and f.target=m.id
      where m.id<>auth.uid() and strpos(m.handle,${q})>0
      order by (m.handle=${q}) desc, following desc, m.handle limit 20`;
    return { participating: true, people };
  });
}

export function memberProfileFor(
  me: string,
  handle: string,
): Promise<MemberProfile | null> {
  return asViewer(me, async (db) => {
    const [profile] = await db.$queryRaw<
      MemberProfile[]
    >`select * from expression.member_profile(${handle})`;
    return profile ?? null;
  });
}

export function memberConnectionsFor(
  me: string,
  id: string,
  view: ConnectionView,
  after?: string,
): Promise<MemberConnections> {
  return asViewer(me, async (db) => {
    const rows = await db.$queryRaw<
      Person[]
    >`select * from expression.member_connections(${id}::uuid,${view},${after ?? null})`;
    const people = rows.slice(0, 20);
    return {
      people,
      next: rows.length > 20 ? people.at(-1)?.handle : undefined,
    };
  });
}
