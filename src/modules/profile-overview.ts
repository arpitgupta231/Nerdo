import "server-only";
import { asViewer } from "@/lib/database";
import { ApiError } from "@/lib/api/http";
import {
  resolveFavouriteRows,
  type FavouriteRow,
  type ProfileFavouritesData,
} from "./profile-favourites";

export type MemberOverview = ProfileFavouritesData & {
  displayName: string;
  bio: string;
};

export async function memberOverviewFor(
  viewerId: string,
  memberId: string,
): Promise<MemberOverview | null> {
  const row = await asViewer(viewerId, async (db) => {
    const [data] = await db.$queryRaw<
      { displayName: string; bio: string; favourites: FavouriteRow[] }[]
    >`select * from expression.member_overview(${memberId}::uuid)`;
    return data;
  });
  if (!row) return null;
  return {
    displayName: row.displayName,
    bio: row.bio,
    ...(await resolveFavouriteRows(row.favourites)),
  };
}

export async function profileSharingFor(viewerId: string) {
  return asViewer(viewerId, async (db) => {
    const [state] = await db.$queryRaw<
      { shared: boolean }[]
    >`select exists(select from expression.profile_shares where owner=auth.uid()) shared`;
    return state?.shared ?? false;
  });
}

export async function setProfileSharing(viewerId: string, shared: boolean) {
  return asViewer(viewerId, async (db) => {
    if (shared) {
      const [state] = await db.$queryRaw<
        { participating: boolean }[]
      >`select exists(select from expression.members where id=auth.uid()) participating`;
      if (!state?.participating)
        throw new ApiError(
          403,
          "forbidden",
          "Join Feed before sharing your overview.",
        );
      await db.$executeRaw`insert into expression.profile_shares(owner) values(auth.uid()) on conflict do nothing`;
    } else {
      await db.$executeRaw`delete from expression.profile_shares where owner=auth.uid()`;
    }
    return { shared };
  });
}
