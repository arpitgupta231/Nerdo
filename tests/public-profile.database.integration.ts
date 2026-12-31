import { expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { asViewer } from "@/lib/database";
import { memberConnectionsFor, memberProfileFor } from "@/modules/people";
import { timeline, writeFeed } from "@/modules/feed-repository";

const url = new URL(process.env.DATABASE_URL!);
it.skipIf(!["localhost", "127.0.0.1"].includes(url.hostname))(
  "only eligible members can see viewer-visible profiles, connections and posts",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url.href }),
    });
    const ids = Array.from({ length: 4 }, () => crypto.randomUUID());
    const [owner, viewer, third, outsider] = ids;
    const handles = ids.map((id) => "qa_" + id.slice(0, 8));
    try {
      for (const [index, id] of ids.entries()) {
        await db.$executeRaw`insert into auth.users(id) values (${id}::uuid)`;
        await db.$executeRaw`insert into public.profiles(id,username,display_name,bio)
          values(${id}::uuid,${handles[index]},'Private name','Private bio')`;
        if (id !== outsider) await writeFeed(id, { action: "join" });
      }
      await writeFeed(viewer, { action: "follow", id: owner });
      await writeFeed(third, { action: "follow", id: owner });
      await writeFeed(owner, { action: "follow", id: viewer });
      expect(await memberProfileFor(viewer, handles[0])).toEqual({
        id: owner,
        handle: handles[0],
        following: true,
        mutual: true,
        followerCount: 2,
        followingCount: 1,
      });
      expect(
        (await memberConnectionsFor(viewer, owner, "followers")).people
          .map((p) => p.id)
          .sort(),
      ).toEqual([viewer, third].sort());
      expect(
        (await memberConnectionsFor(viewer, owner, "following")).people.map(
          (p) => p.id,
        ),
      ).toEqual([viewer]);
      expect(await memberProfileFor(outsider, handles[0])).toBeNull();
      expect(
        (await memberConnectionsFor(outsider, owner, "followers")).people,
      ).toEqual([]);
      expect(await memberProfileFor(viewer, handles[3])).toBeNull();

      // Original low-level follows RLS remains owner-only.
      expect(
        await asViewer(
          viewer,
          (tx) =>
            tx.$queryRaw`select owner from expression.follows where owner=${third}::uuid`,
        ),
      ).toEqual([]);
      await writeFeed(owner, {
        action: "post",
        body: "Visible",
        audience: "members",
      });
      await writeFeed(owner, {
        action: "post",
        body: "Mutual",
        audience: "mutuals",
      });
      await writeFeed(owner, {
        action: "post",
        body: "Private",
        audience: "private",
      });
      expect(
        (await timeline(viewer, { member: owner })).posts
          .map((p) => p.body)
          .sort(),
      ).toEqual(["Mutual", "Visible"]);
      await writeFeed(third, { action: "block", id: viewer });
      expect(await memberProfileFor(viewer, handles[2])).toBeNull();
      expect(await memberProfileFor(third, handles[1])).toBeNull();
      expect(
        (await memberConnectionsFor(viewer, owner, "followers")).people.map(
          (p) => p.id,
        ),
      ).toEqual([viewer]);
      expect((await memberProfileFor(viewer, handles[0]))?.followerCount).toBe(
        1,
      );
      expect(
        (await memberConnectionsFor(viewer, third, "followers")).people,
      ).toEqual([]);
      await writeFeed(viewer, { action: "unfollow", id: owner });
      expect((await memberProfileFor(viewer, handles[0]))?.following).toBe(
        false,
      );
      expect(
        (await timeline(viewer, { member: owner })).posts.map((p) => p.body),
      ).toEqual(["Visible"]);
      await writeFeed(owner, { action: "block", id: viewer });
      expect(await memberProfileFor(viewer, handles[0])).toBeNull();
      expect((await timeline(viewer, { member: owner })).posts).toEqual([]);

      expect(
        await db.$queryRaw`select has_function_privilege('anon','expression.member_profile(text)','execute') profile,
          has_function_privilege('anon','expression.member_connections(uuid,text,text)','execute') connections`,
      ).toEqual([{ profile: false, connections: false }]);
    } finally {
      for (const id of ids)
        await db.$executeRaw`delete from auth.users where id=${id}::uuid`;
      await db.$disconnect();
    }
  },
);
