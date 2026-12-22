import { expect, it } from "vitest";
import { asViewer } from "@/lib/database";
import { findProfile } from "@/modules/profile-repository";
import { tasteFor } from "@/modules/taste-repository";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import * as library from "@/modules/library-repository";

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
    expect(await tasteFor(id)).toMatchObject({
      ratings: 0,
      viewings: 0,
      genres: [],
      directors: [],
    });
  }
});

const url = new URL(process.env.DATABASE_URL!);
it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "writes and removes a private library on disposable local Postgres",
  async () => {
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const uid = crypto.randomUUID();
    const id = crypto.randomUUID();
    const rollback = new Error("rollback fixture");
    try {
      await expect(
        client.$transaction(async (tx) => {
          await tx.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
          await tx.$executeRaw`insert into public.catalog_titles(id,kind,title) values (${id}::uuid,'movie','Test')`;
          await tx.$executeRaw`set local role authenticated`;
          await tx.$queryRaw`select set_config('request.jwt.claim.sub',${uid},true)`;
          const saved = await library.updateEntry(tx, {
            id,
            rating: 4.5,
            favourite: true,
            watchlist: true,
            review: "Ending",
            spoiler: true,
          });
          expect(saved).toMatchObject({
            rating: 4.5,
            average: 4.5,
            ratingCount: 1,
            spoiler: true,
          });
          const collection = await library.createCollection(tx, {
            name: "Weekend",
          });
          await library.setMembership(tx, {
            ...collection,
            titleId: id,
            included: true,
          });
          expect((await library.collections(tx, id))[0].included).toBe(true);
          const log = await library.addLog(tx, {
            id,
            date: "2026-01-01",
            note: "Rewatch",
          });
          expect(
            (await library.list(tx, { view: "diary", page: 1 })).items[0]
              .diaryId,
          ).toBe(log.id);
          await library.removeLog(tx, log);
          await library.removeCollection(tx, collection);
          expect(
            (await library.updateEntry(tx, { id, rating: null })).average,
          ).toBeNull();
          throw rollback;
        }),
      ).rejects.toBe(rollback);
    } finally {
      await client.$disconnect();
    }
  },
);
