import { expect, it } from "vitest";
import { asViewer } from "@/lib/database";
import { findProfile } from "@/modules/profile-repository";

it("scopes Prisma to the authenticated role and isolates pooled viewer identities", async () => {
  const ids = [crypto.randomUUID(), crypto.randomUUID()];
  for (const id of ids) {
    const rows = await asViewer(
      id,
      (db) =>
        db.$queryRaw`SELECT current_user::text as role, auth.uid()::text as id, row_security_active('public.profiles') as protected`,
    );
    expect(rows).toEqual([{ role: "authenticated", id, protected: true }]);
    expect(await findProfile(id)).toBeNull();
  }
});
