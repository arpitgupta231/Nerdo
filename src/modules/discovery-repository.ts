import { ApiError } from "@/lib/api/http";
import { asViewer } from "@/lib/database";
import type {
  Community,
  Discovery,
  DiscoveryCommand,
} from "./discovery-contract";

export function joinedCommunitiesFor(me: string): Promise<Community[]> {
  return asViewer(me, async (db) => {
    const rows = await db.$queryRaw<{ topic: Community }[]>`
      select topic from expression.community_joins
      where owner=auth.uid() order by topic`;
    return rows.map((row) => row.topic);
  });
}

export function discoveryFor(me: string): Promise<Discovery> {
  return asViewer(me, async (db) => {
    const [state] = await db.$queryRaw<Discovery[]>`
      select exists(select from expression.members where id = auth.uid()) participating,
        array(select topic from expression.community_joins where owner = auth.uid() order by topic) communities,
        array(select genre from expression.match_genres where owner = auth.uid() order by slot) genres,
        coalesce((select json_agg(m order by cardinality(m.shared) desc, m.handle collate "C")
                  from expression.taste_matches() m), '[]') matches`;
    return state;
  });
}

export function saveDiscovery(
  me: string,
  command: DiscoveryCommand,
): Promise<{ ok: true }> {
  return asViewer(me, async (db) => {
    if (command.action === "match") {
      // The owner may have no picks yet, so there is no row to lock. Take a
      // transaction-scoped lock before any read or delete. On a pooled
      // connection this releases automatically at commit or rollback, and the
      // following statements see the latest committed selection.
      await db.$queryRaw<{ locked: string }[]>`
        select pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtextextended('nerdo:discovery:match:' || auth.uid()::text, 0)
        )::text as locked`;
    }
    const [state] = await db.$queryRaw<{ participating: boolean }[]>`
      select exists(select from expression.members where id = auth.uid()) participating`;
    if (!state.participating)
      throw new ApiError(
        403,
        "participation_required",
        "Join the member feed first.",
      );

    if (command.action === "match") {
      // Replace the full selection under the same owner lock. Empty opts out.
      await db.$executeRaw`delete from expression.match_genres where owner = auth.uid()`;
      if (command.genres.length)
        await db.$executeRaw`
          insert into expression.match_genres (slot, genre)
          select ordinal::smallint, genre
          from jsonb_array_elements_text(${JSON.stringify(command.genres)}::jsonb)
            with ordinality as choices(genre, ordinal)`;
    } else if (command.action === "join") {
      const [record] = await db.$queryRaw<{ slug: string }[]>`
        select slug from expression.communities where slug=${command.community}`;
      if (!record) throw new ApiError(404, "not_found", "Community not found.");
      await db.$executeRaw`
        insert into expression.community_joins (topic)
        values (${command.community}) on conflict do nothing`;
    } else {
      await db.$executeRaw`
        delete from expression.community_joins
        where owner = auth.uid() and topic = ${command.community}`;
    }
    return { ok: true };
  });
}
