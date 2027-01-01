import { timeline, writeFeed } from "@/modules/feed-repository";
import { feedData } from "@/modules/feed-contract";
import { relatedPosts } from "@/modules/related-posts-repository";
import { expect, it } from "vitest";
import { asViewer } from "@/lib/database";
import { findProfile } from "@/modules/profile-repository";
import { tasteFor } from "@/modules/taste-repository";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import * as library from "@/modules/library-repository";
import { profileFavouriteRows } from "@/modules/profile-favourites";
import { discoveryFor, saveDiscovery } from "@/modules/discovery-repository";
import type { Genre } from "@/modules/discovery-contract";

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
  "keeps one review thread across Library edits, ratings and Feed audience changes",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const writer = crypto.randomUUID(),
      reader = crypto.randomUUID(),
      id = crypto.randomUUID();
    const save = (
      fields: Omit<Parameters<typeof library.updateEntry>[1], "id">,
    ) => asViewer(writer, (tx) => library.updateEntry(tx, { id, ...fields }));
    const read = async () =>
      feedData
        .parse(await timeline(reader, { media: "tv" }))
        .posts.filter((post) => post.author === writer);
    try {
      for (const uid of [writer, reader]) {
        await db.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
        await db.$executeRaw`insert into public.profiles(id,username,display_name)
          values (${uid}::uuid,${"qa_" + uid.slice(0, 8)},'Fixture')`;
        await writeFeed(uid, { action: "join" });
      }
      await db.$executeRaw`insert into public.catalog_titles(id,kind,title) values (${id}::uuid,'tv','Pilot')`;
      await db.$executeRaw`insert into expression.community_joins(owner,topic,joined_at) values (${writer}::uuid,'album',now()-interval '1 minute')`;
      const surfaces = async (visible: boolean) => {
        const matches = (posts: { author: string }[]) =>
          posts.some((p) => p.author === writer);
        for (const query of [{}, { media: "tv" as const }, { member: writer }])
          expect(matches((await timeline(reader, query)).posts)).toBe(visible);
        expect(
          matches((await relatedPosts(reader, { kind: "title", id })).posts),
        ).toBe(visible);
      };
      const repeatOn = "2001-01-01";
      const logs = () =>
        asViewer(writer, (tx) => library.list(tx, { view: "diary", page: 1 }));
      await expect(
        save({ review: "First", repeatOn, reviewAudience: "members" }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await logs()).total).toBe(0);
      await save({ review: "Personal", reviewAudience: "private" });
      expect((await timeline(writer, { member: writer })).posts).toEqual([]);
      expect((await logs()).total).toBe(1);
      expect(await save({ review: "Private repeat", repeatOn })).toMatchObject({
        reviewRepeat: true,
      });
      expect((await timeline(writer, { member: writer })).posts).toEqual([]);
      const privateLog = (await logs()).items.find(
        (row) => row.date === repeatOn,
      )!;
      await asViewer(writer, (tx) =>
        library.removeLog(tx, { id: privateLog.diaryId! }),
      );
      expect((await save({ review: "Personal" })).reviewRepeat).toBe(false);
      await save({ review: null });
      await save({ review: "One way", reviewAudience: "followers", rating: 4 });
      await surfaces(false);
      await writeFeed(reader, { action: "follow", id: writer });
      await surfaces(true);
      expect(
        (await timeline(reader, { following: "yes" })).posts[0].review?.rating,
      ).toBe(4);
      await writeFeed(reader, { action: "unfollow", id: writer });
      await surfaces(false);
      await save({
        review: "Independent of the TV tag",
        previousReviewAudience: "followers",
        reviewAudience: "community:album",
      });
      await surfaces(false);
      await saveDiscovery(reader, { action: "join", community: "album" });
      await surfaces(true);
      expect(
        (await timeline(reader, { community: "album" })).posts[0].title_id,
      ).toBe(id);
      expect((await timeline(reader, { community: "tv" })).posts).toEqual([]);
      const thread = (await read())[0];
      await writeFeed(reader, { action: "heart", id: thread.id });
      await writeFeed(reader, {
        action: "comment",
        id: thread.id,
        body: "Topic reply",
      });
      const reply = (await read())[0].comments[0].id;
      expect(
        (await timeline(reader, { olderReply: reply })).posts,
      ).toHaveLength(1);
      await writeFeed(writer, { action: "block", id: reader });
      await surfaces(false);
      expect((await timeline(reader, { olderReply: reply })).posts).toEqual([]);
      await writeFeed(writer, { action: "unblock", id: reader });
      await surfaces(true);
      await saveDiscovery(reader, { action: "leave", community: "album" });
      await surfaces(false);
      expect((await timeline(reader, { olderReply: reply })).posts).toEqual([]);
      await writeFeed(writer, {
        action: "audience",
        id: thread.id,
        audience: "private",
      });
      await save({
        review: "Private edit",
        previousReviewAudience: "private",
        reviewAudience: "private",
      });
      expect((await timeline(writer, { member: writer })).posts).toMatchObject([
        {
          id: thread.id,
          body: "Private edit",
          destination: "album",
          audience: "private",
        },
      ]);
      await surfaces(false);
      await save({ review: null });
      const race = await Promise.allSettled([
        save({ review: "A", reviewAudience: "followers" }),
        save({ review: "B", reviewAudience: "community:album" }),
      ]);
      expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const current = (await asViewer(writer, (tx) => library.entry(tx, id)))
        .reviewAudience!;
      await Promise.allSettled([
        save({ review: null }),
        save({
          review: "Edit",
          previousReviewAudience: current,
          reviewAudience: "members",
        }),
      ]);
      expect((await timeline(writer, { member: writer })).posts).toEqual([]);
      expect(
        (await asViewer(writer, (tx) => library.entry(tx, id))).review,
      ).toBeNull();
      const { reviewAudience } = await save({ rating: 4.5 });
      expect(reviewAudience).toBe("members");
      expect(await read()).toEqual([]);
      const publish = () =>
        save({
          review: "First watch",
          reviewAudience: "members",
          spoiler: true,
        });
      await Promise.all([publish(), publish()]);
      const posts = await read();
      expect(posts).toHaveLength(1);
      const [post] = posts;
      expect((await timeline(writer, {})).posts).toEqual(posts);
      expect((await timeline(writer, { media: "tv" })).posts).toEqual(posts);
      expect((await timeline(writer, { media: "movie" })).posts).toEqual([]);
      expect((await timeline(writer, { following: "yes" })).posts).toEqual([]);
      expect((await timeline(writer, { community: "tv" })).posts).toEqual([]);
      expect(post).toMatchObject({
        title_id: id,
        title: "Pilot",
        destination: "feed",
        community: null,
        body: "First watch",
        review: { rating: 4.5, kind: "tv", spoiler: true },
      });
      await expect(
        save({ review: "Private draft", reviewAudience: "private", repeatOn }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await logs()).total).toBe(1);
      expect((await read())[0].body).toBe("First watch");
      expect(post.review?.repeat).toBe(false);
      const repeat = () =>
        save({
          review: "First watch",
          repeatOn,
          previousReviewAudience: "members",
          reviewAudience: "members",
        });
      await Promise.all([repeat(), repeat()]);
      await repeat();
      expect((await logs()).total).toBe(2);
      expect((await read())[0].review?.repeat).toBe(true);
      expect(
        (await relatedPosts(reader, { kind: "title", id })).posts[0].review
          ?.repeat,
      ).toBe(true);
      await writeFeed(reader, { action: "heart", id: post.id });
      await writeFeed(reader, {
        action: "comment",
        id: post.id,
        body: "I agree",
      });
      await save({ review: "Another look", spoiler: false });
      await save({ rating: null });
      expect(await read()).toMatchObject([
        {
          id: post.id,
          created: post.created,
          body: "Another look",
          review: { rating: null, spoiler: false, repeat: true },
          hearts: 1,
          liked: true,
          comments: [{ body: "I agree" }],
        },
      ]);
      expect(
        (await relatedPosts(reader, { kind: "title", id })).posts,
      ).toMatchObject([
        {
          id: post.id,
          body: "Another look",
          review: { rating: null, spoiler: false, repeat: true },
        },
      ]);
      expect((await logs()).total).toBe(2);
      await save({ review: "Another look", repeatOn: null });
      expect((await read())[0].review?.repeat).toBe(false);
      const repeatLog = (await logs()).items.find(
        (row) => row.date === repeatOn,
      )!;
      await asViewer(writer, (tx) =>
        library.removeLog(tx, { id: repeatLog.diaryId! }),
      );
      await writeFeed(writer, {
        action: "audience",
        id: post.id,
        audience: "private",
      });
      expect(
        await save({ review: "Only me", reviewAudience: "members" }),
      ).toMatchObject({ reviewAudience: "private" });
      expect(await read()).toEqual([]);
      expect((await timeline(writer, {})).posts).toEqual([]);
      await expect(
        save({
          review: "Stale",
          previousReviewAudience: "members",
          reviewAudience: "members",
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await timeline(writer, { member: writer })).posts).toMatchObject([
        { id: post.id, audience: "private", body: "Only me" },
      ]);
      expect(
        await asViewer(writer, (tx) =>
          library.list(tx, { view: "diary", page: 1 }),
        ),
      ).toMatchObject({
        total: 1,
        items: [{ review: "Only me", reviewAudience: "private" }],
      });
      await save({
        review: "Friends",
        previousReviewAudience: "private",
        reviewAudience: "mutuals",
      });
      expect((await timeline(writer, {})).posts).toMatchObject([
        {
          id: post.id,
          audience: "mutuals",
          body: "Friends",
          hearts: 1,
          commentCount: 1,
        },
      ]);
      await writeFeed(reader, { action: "follow", id: writer });
      expect(await read()).toEqual([]);
      await writeFeed(writer, { action: "follow", id: reader });
      expect(await read()).toMatchObject([{ id: post.id, body: "Friends" }]);
      await save({
        review: "Private again",
        previousReviewAudience: "mutuals",
        reviewAudience: "private",
      });
      expect(await read()).toEqual([]);
      expect((await timeline(writer, {})).posts).toEqual([]);
      await save({
        review: "All",
        previousReviewAudience: "private",
        reviewAudience: "members",
      });
      expect(await read()).toMatchObject([
        { id: post.id, audience: "members" },
      ]);
      const [confirmation, deletion] = await Promise.allSettled([
        repeat(),
        save({ review: null }),
      ]);
      expect(deletion.status).toBe("fulfilled");
      if (confirmation.status === "rejected")
        expect(confirmation.reason).toMatchObject({ status: 409 });
      expect((await logs()).total).toBe(
        confirmation.status === "fulfilled" ? 2 : 1,
      );
      expect(
        await asViewer(writer, (tx) => library.entry(tx, id)),
      ).toMatchObject({ review: null, reviewRepeat: false });
      await expect(
        save({
          review: "Deleted",
          previousReviewAudience: "members",
          reviewAudience: "members",
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect((await timeline(writer, {})).posts).toEqual([]);
      expect((await timeline(writer, { member: writer })).posts).toEqual([]);
      expect(await tasteFor(writer)).toMatchObject({ ratings: 0, viewings: 1 });
    } finally {
      for (const uid of [writer, reader])
        await db.$executeRaw`delete from auth.users where id=${uid}::uuid`;
      await db.$executeRaw`delete from public.catalog_titles where id=${id}::uuid`;
      await db.$disconnect();
    }
  },
);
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
            (await library.list(tx, { view: "diary", page: 1 })).items.map(
              (row) => row.diaryId,
            ),
          ).toContain(log.id);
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

it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "keeps own posts off paged feeds while preserving profile and thread visibility",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const author = crypto.randomUUID(),
      reader = crypto.randomUUID();
    try {
      for (const uid of [author, reader]) {
        await db.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
        await db.$executeRaw`insert into public.profiles(id,username,display_name) values (${uid}::uuid,${"qa_" + uid.slice(0, 8)} ,'Fixture')`;
        await writeFeed(uid, { action: "join" });
      }
      await db.$executeRaw`insert into expression.community_joins(owner,topic,joined_at)
        values (${author}::uuid,'album',now()-interval '1 day'),(${reader}::uuid,'album',now()-interval '1 day')`;
      await db.$executeRaw`insert into expression.posts(author,body,audience,created,music_kind,music_id,destination)
        select ${author}::uuid,'Fixture '||n,'members',now()-interval '1 hour','album',gen_random_uuid(),'album' from generate_series(1,12) n`;
      await writeFeed(reader, { action: "follow", id: author });
      await db.$executeRaw`insert into expression.posts(author,body,audience,created,music_kind,music_id,destination)
        values (${reader}::uuid,'Shared','members',now()-interval '1 minute','album',gen_random_uuid(),null),
               (${reader}::uuid,'Earlier','members',now()-interval '2 hours','album',gen_random_uuid(),'feed')`;
      await writeFeed(reader, {
        action: "post",
        body: "Private",
        audience: "private",
      });
      await db.$executeRaw`insert into expression.posts(author,body,audience,hidden)
        values (${reader}::uuid,'Hidden','members',true)`;
      const own = await timeline(reader, { member: reader });
      expect(own.posts.map((p) => p.body)).toEqual([
        "Private",
        "Shared",
        "Earlier",
      ]);
      const mixed = await timeline(author, {});
      expect(mixed.posts).toMatchObject([
        { body: "Shared", community: { slug: "album", title: "Albums" } },
        { body: "Earlier", community: null },
      ]);
      const first = await timeline(reader, { member: author });
      expect(first.more).toBe(true);
      expect(first.posts[0].community).toEqual({
        slug: "album",
        title: "Albums",
      });
      expect(
        own.posts.find((post) => post.body === "Private")?.community,
      ).toBeNull();
      const tail = first.posts.at(-1)!;
      const next = await timeline(reader, {
        member: author,
        before: tail.created,
        last: tail.id,
      });
      expect(next.more).toBe(false);
      expect(
        new Set([...first.posts, ...next.posts].map((p) => p.id)).size,
      ).toBe(12);
      for (const filter of [
        {},
        { following: "yes" },
        { media: "album" },
        { following: "yes", media: "album" },
        { community: "album" },
      ] as const) {
        const page = await timeline(reader, filter);
        expect(page.posts).toEqual(first.posts);
        expect(page.more).toBe(true);
        const older = await timeline(reader, {
          ...filter,
          before: tail.created,
          last: tail.id,
        });
        expect(older.posts).toEqual(next.posts);
        expect(older.more).toBe(false);
      }
      const post = first.posts[0].id;
      await db.$executeRaw`insert into expression.comments(author,post,body,created) select ${author}::uuid,${post}::uuid,'Reply '||n,statement_timestamp() from generate_series(1,31)n`;
      const thread = (await timeline(reader, { member: author })).posts[0];
      expect(thread.moreReplies).toBe(true);
      expect(thread.comments).toHaveLength(30);
      const olderReply = thread.comments.at(-1)!.id;
      const older = (await timeline(reader, { olderReply })).posts;
      expect((await timeline(author, { olderReply })).posts).toEqual(older);
      expect(older).toHaveLength(1);
      expect(older[0].comments).toHaveLength(1);
      expect(older[0].moreReplies).toBe(false);
      expect(thread.comments.map((c) => c.id)).not.toContain(
        older[0].comments[0].id,
      );
      await writeFeed(author, { action: "block", id: reader });
      expect((await timeline(reader, { olderReply })).posts).toEqual([]);
    } finally {
      await db.$executeRaw`delete from auth.users where id in (${author}::uuid,${reader}::uuid)`;
      await db.$disconnect();
    }
  },
);

it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "isolates profile favourites by owner and caps each media kind at three",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const owner = crypto.randomUUID();
    const other = crypto.randomUUID();
    const movies = Array.from({ length: 4 }, () => crypto.randomUUID()).sort();
    const albums = Array.from({ length: 4 }, () => crypto.randomUUID()).sort();
    const tv = crypto.randomUUID();
    const ratedOnly = crypto.randomUUID();
    const rollback = new Error("rollback favourite fixture");
    try {
      await expect(
        db.$transaction(async (tx) => {
          for (const uid of [owner, other]) {
            await tx.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
            await tx.$executeRaw`insert into public.profiles(id,username,display_name) values (${uid}::uuid,${"qa_" + uid.slice(0, 8)},'Fixture')`;
          }
          for (const [kind, ids] of [
            ["movie", [...movies, ratedOnly]],
            ["album", albums],
            ["tv", [tv]],
          ] as const)
            for (const id of ids)
              await tx.$executeRaw`insert into public.catalog_titles(id,kind,title) values (${id}::uuid,${kind},'Favourite fixture')`;
          await tx.$executeRaw`set local role authenticated`;
          await tx.$queryRaw`select set_config('request.jwt.claim.sub',${owner},true)`;
          for (const id of [...movies, ...albums, tv])
            await library.updateEntry(tx, { id, favourite: true });
          await library.updateEntry(tx, { id: ratedOnly, rating: 5 });
          const rows = await profileFavouriteRows(tx);
          expect(
            rows.filter((row) => row.kind === "movie").map((row) => row.id),
          ).toEqual(movies.slice(1).reverse());
          expect(
            rows.filter((row) => row.kind === "album").map((row) => row.id),
          ).toEqual(albums.slice(1).reverse());
          expect(rows.map((row) => row.id)).toContain(tv);
          expect(rows.map((row) => row.id)).not.toContain(ratedOnly);
          expect(
            (await library.list(tx, { view: "favourites", page: 1 })).items,
          ).toHaveLength(9);
          await tx.$queryRaw`select set_config('request.jwt.claim.sub',${other},true)`;
          expect(await profileFavouriteRows(tx)).toEqual([]);
          await library.updateEntry(tx, { id: movies[0], favourite: true });
          expect(await profileFavouriteRows(tx)).toMatchObject([
            { id: movies[0], kind: "movie" },
          ]);
          await tx.$queryRaw`select set_config('request.jwt.claim.sub',${owner},true)`;
          expect(await profileFavouriteRows(tx)).toEqual(rows);
          throw rollback;
        }),
      ).rejects.toBe(rollback);
    } finally {
      await db.$disconnect();
    }
  },
);

it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "serializes simultaneous first matching choices per owner without blocking other owners",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const owner = crypto.randomUUID();
    const other = crypto.randomUUID();
    const label = "nerdo:discovery:match:" + owner;
    const ready = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const first: Genre[] = ["Drama", "Comedy"];
    const second: Genre[] = ["Thriller", "Music", "Fantasy"];
    const independent: Genre[] = ["Animation"];
    const pending: Promise<PromiseSettledResult<{ ok: true }>[]>[] = [];
    let holding: Promise<void> | undefined;

    // Observe the lock queue itself, not a guessed delay. These are only
    // synthetic accounts in the explicitly disposable database.
    async function waitForQueued(count: number) {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const [result] = await db.$queryRaw<{ queued: number }[]>`
          select count(*)::int queued from pg_catalog.pg_locks
          where locktype='advisory' and not granted and objsubid=1
            and database=(select oid from pg_catalog.pg_database where datname=current_database())
            and classid::bigint = ((pg_catalog.hashtextextended(${label},0) >> 32) & 4294967295)
            and objid::bigint = (pg_catalog.hashtextextended(${label},0) & 4294967295)`;
        if (result.queued >= count) return true;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      return false;
    }
    function queue(genres: Genre[]) {
      pending.push(
        Promise.allSettled([saveDiscovery(owner, { action: "match", genres })]),
      );
    }

    try {
      for (const uid of [owner, other]) {
        await db.$executeRaw`insert into auth.users(id) values (${uid}::uuid)`;
        await db.$executeRaw`insert into public.profiles(id,username,display_name)
          values (${uid}::uuid,${"qa_" + uid.slice(0, 8)},'Matching fixture')`;
        await writeFeed(uid, { action: "join" });
      }
      expect((await discoveryFor(owner)).genres).toEqual([]);
      holding = db.$transaction(
        async (tx) => {
          await tx.$queryRaw`select pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtextextended(${label},0)
          )::text`;
          ready.resolve();
          await release.promise;
        },
        { timeout: 15000 },
      );
      await Promise.race([ready.promise, holding]);

      queue(first);
      expect(await waitForQueued(1)).toBe(true);
      expect(
        await saveDiscovery(other, { action: "match", genres: independent }),
      ).toEqual({ ok: true });
      expect((await discoveryFor(other)).genres).toEqual(independent);
      // Both edits start before the first insert exists; the same owner
      // serialization must make both succeed with one intact selection.
      queue(second);
      expect(await waitForQueued(2)).toBe(true);
      release.resolve();
      await holding;
      expect((await Promise.all(pending)).flat()).toEqual([
        { status: "fulfilled", value: { ok: true } },
        { status: "fulfilled", value: { ok: true } },
      ]);
      const selected = (await discoveryFor(owner)).genres;
      expect([first, second]).toContainEqual(selected);

      expect(
        await saveDiscovery(owner, { action: "match", genres: [] }),
      ).toEqual({
        ok: true,
      });
      expect((await discoveryFor(owner)).genres).toEqual([]);
      expect((await discoveryFor(other)).genres).toEqual(independent);
    } finally {
      release.resolve();
      await Promise.allSettled([holding, ...pending]);
      for (const uid of [owner, other])
        await db.$executeRaw`delete from auth.users where id=${uid}::uuid`;
      await db.$disconnect();
    }
  },
);

it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "paginates mixed library shelves after media filtering and keeps repeat listens in the diary",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const owner = crypto.randomUUID(),
      album = crypto.randomUUID(),
      movie = crypto.randomUUID(),
      tv = crypto.randomUUID();
    const rollback = new Error("rollback library fixture");
    try {
      await expect(
        db.$transaction(async (tx) => {
          await tx.$executeRaw`insert into auth.users(id) values (${owner}::uuid)`;
          await tx.$executeRaw`insert into public.profiles(id,username,display_name) values (${owner}::uuid,${"qa_" + owner.slice(0, 8)},'Fixture')`;
          await tx.$executeRaw`insert into public.catalog_titles(id,kind,title) values (${album}::uuid,'album','Alpha'),(${movie}::uuid,'movie','Zulu'),(${tv}::uuid,'tv','Beta')`;
          await tx.$executeRaw`with titles as (
     insert into public.catalog_titles(id,kind,title)
     select gen_random_uuid(),'album','Record '||n from generate_series(1,20) n returning id
   ) insert into public.library_entries(user_id,title_id,favourite) select ${owner}::uuid,id,true from titles`;
          await tx.$executeRaw`set local role authenticated`;
          await tx.$queryRaw`select set_config('request.jwt.claim.sub',${owner},true)`;
          await library.addLog(tx, {
            id: album,
            date: "2021-01-01",
            note: "First",
          });
          await library.updateEntry(tx, {
            id: album,
            rating: 5,
            review: "Loved it",
          });
          await library.addLog(tx, {
            id: album,
            date: "2021-01-02",
            note: "Again",
          });
          await library.updateEntry(tx, { id: movie, rating: 1 });
          await library.updateEntry(tx, { id: tv, watchlist: true });
          const page = await library.list(tx, {
            view: "all",
            media: "album",
            sort: "title",
            page: 1,
          });
          expect(page).toMatchObject({ total: 21, pages: 2 });
          expect(page.items[0].title.id).toEqual(album);
          const next = await library.list(tx, {
            view: "all",
            media: "album",
            sort: "title",
            page: 2,
          });
          expect(
            new Set([...page.items, ...next.items].map((item) => item.title.id))
              .size,
          ).toEqual(21);
          const logs = await library.list(tx, {
            view: "diary",
            media: "album",
            sort: "oldest",
            page: 1,
          });
          expect(logs.items.map((i) => i.note)).toEqual(["First", "Again"]);
          for (const log of logs.items) {
            expect(log).toMatchObject({ rating: 5, review: "Loved it" });
            expect(log.loggedAt).toMatch(/Z$/);
          }
          const sorted = await library.list(tx, {
            view: "all",
            sort: "lowest",
            page: 1,
          });
          expect(sorted.items.slice(0, 3).map((item) => item.rating)).toEqual([
            1,
            5,
            null,
          ]);
          expect(
            (
              await library.list(tx, {
                view: "watchlist",
                media: "tv",
                page: 1,
              })
            ).items[0].title.id,
          ).toEqual(tv);
          throw rollback;
        }),
      ).rejects.toBe(rollback);
    } finally {
      await db.$disconnect();
    }
  },
);
