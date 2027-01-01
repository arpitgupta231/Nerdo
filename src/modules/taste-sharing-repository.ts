import "server-only";
import { asViewer } from "@/lib/database";
import { ApiError } from "@/lib/api/http";
import { sharedPortrait, type TasteSummary } from "./shared-taste";
import type { Prisma } from "@/generated/prisma/client";

// Preview can precede the separately approved database rollout.
async function available(db: Prisma.TransactionClient) {
  const [status] = await db.$queryRaw<
    { ready: boolean }[]
  >`select to_regprocedure('expression.taste_summary(uuid)') is not null ready`;
  return status.ready;
}

export function sharedTasteFor(viewer: string, owner: string) {
  return asViewer(viewer, async (db) => {
    if (!(await available(db))) return null;
    const [row] = await db.$queryRaw<
      { summary: TasteSummary | null }[]
    >`select expression.taste_summary(${owner}::uuid) summary`;
    return sharedPortrait(row.summary);
  });
}

export function tasteSharingFor(viewer: string) {
  return asViewer(viewer, async (db) => {
    if (!(await available(db))) return null;
    const [row] = await db.$queryRaw<
      { shared: boolean; joined: boolean; summary: TasteSummary | null }[]
    >`
 select exists(select from expression.taste_shares where owner=auth.uid()) shared,
 expression.allowed(auth.uid()) joined,expression.taste_summary(auth.uid()) summary`;
    return {
      shared: row.shared,
      joined: row.joined,
      preview: sharedPortrait(row.summary),
    };
  });
}

export function setTasteSharing(viewer: string, shared: boolean) {
  return asViewer(viewer, async (db) => {
    if (!(await available(db)))
      throw new ApiError(503, "unavailable", "Taste sharing is unavailable.");
    if (shared) {
      const [row] = await db.$queryRaw<
        { summary: TasteSummary | null }[]
      >`select expression.taste_summary(auth.uid()) summary`;
      if (!sharedPortrait(row.summary))
        throw new ApiError(
          403,
          "forbidden",
          "Join Feed and build a supported taste profile before sharing.",
        );
      await db.$executeRaw`insert into expression.taste_shares(owner) values(auth.uid()) on conflict do nothing`;
    } else
      await db.$executeRaw`delete from expression.taste_shares where owner=auth.uid()`;
    return { shared };
  });
}
