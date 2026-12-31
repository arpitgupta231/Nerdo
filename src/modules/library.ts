import type { Prisma } from "@/generated/prisma/client";
import { identity } from "@/lib/supabase/client";
import { ApiError } from "@/lib/api/http";
import { asViewer } from "@/lib/database";
import { revisions } from "./review-repository";
import * as repository from "./library-repository";
import type { LibraryQuery } from "./library-validation";
import type { LibraryDetail, LibraryPage } from "./library-types";

export async function withMember<T>(
  request: Request,
  work: (db: Prisma.TransactionClient, memberId: string) => Promise<T>,
) {
  const { user } = await identity(request);
  return asViewer(user.id, async (db) => {
    const profile = await db.profile.findUnique({
      where: { id: user.id },
      select: { id: true },
    });
    if (!profile)
      throw new ApiError(
        403,
        "onboarding_required",
        "Complete onboarding to use your library.",
      );
    return work(db, user.id);
  });
}
export function readRevisions(request: Request, id: string, page: number) {
  return withMember(request, (db) => revisions(db, id, page));
}
export function readLibrary(request: Request, query: LibraryQuery) {
  return withMember<LibraryDetail | LibraryPage>(request, async (db) => {
    if (!("id" in query)) return repository.list(db, query);
    return {
      entry: await repository.entry(db, query.id),
      collections: await repository.collections(db, query.id),
    };
  });
}

function mutation<T, R>(
  operation: (db: Prisma.TransactionClient, input: T) => Promise<R>,
) {
  return (request: Request, input: T) =>
    withMember(request, (db) => operation(db, input));
}
export const updateEntry = mutation(repository.updateEntry);
export const addLog = mutation(repository.addLog);
export const removeLog = mutation(repository.removeLog);
export const createCollection = mutation(repository.createCollection);
export const editCollection = mutation(repository.editCollection);
export const removeCollection = mutation(repository.removeCollection);
export const setMembership = mutation(repository.setMembership);
