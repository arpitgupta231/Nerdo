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
          await tx.$executeRaw`insert into public.profiles(id,username,display_name) values (${uid}::uuid,${"qa_" + uid.slice(0, 8)},'Test')`;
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

it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "serializes concurrent ratings without lost updates",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const ids = [crypto.randomUUID(), crypto.randomUUID()];
    const id = crypto.randomUUID();
    try {
      await db.$executeRaw`insert into public.catalog_titles(id,kind,title) values (${id}::uuid,'movie','Concurrency')`;
      for (const uid of ids) {
        await db.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
        await db.$executeRaw`insert into public.profiles(id,username,display_name) values (${uid}::uuid,${"qa_" + uid.slice(0, 8)},'Test')`;
      }
      await Promise.all(
        ids.map((uid, i) =>
          asViewer(uid, (tx) =>
            library.updateEntry(tx, { id, rating: i ? 4 : 1.5 }),
          ),
        ),
      );
      expect(
        await db.$queryRaw`select rating_count,average from public.catalog_titles where id=${id}::uuid`,
      ).toEqual([{ rating_count: 2, average: 2.75 }]);
      await Promise.all(
        [{ favourite: true }, { watchlist: true }].map((fields) =>
          asViewer(ids[0], (tx) => library.updateEntry(tx, { id, ...fields })),
        ),
      );
      expect(
        await asViewer(ids[0], (tx) => library.entry(tx, id)),
      ).toMatchObject({ rating: 1.5, favourite: true, watchlist: true });
    } finally {
      for (const uid of ids)
        await db.$executeRaw`delete from auth.users where id=${uid}::uuid`;
      await db.$executeRaw`delete from public.catalog_titles where id=${id}::uuid`;
      await db.$disconnect();
    }
  },
);
