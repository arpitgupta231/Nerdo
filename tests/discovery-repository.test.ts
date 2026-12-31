import { beforeEach, expect, it, vi } from "vitest";
import {
  saveDiscovery,
  joinedCommunitiesFor,
} from "@/modules/discovery-repository";
import { ApiError } from "@/lib/api/http";

const mocks = vi.hoisted(() => ({
  asViewer: vi.fn(),
  query: vi.fn(),
  execute: vi.fn(),
}));
vi.mock("@/lib/database", () => ({ asViewer: mocks.asViewer }));
const owner = "10000000-0000-4000-8000-000000000001";

let steps: { sql: string; values: unknown[] }[];
let participating: boolean;

beforeEach(() => {
  vi.resetAllMocks();
  steps = [];
  participating = true;
  mocks.asViewer.mockImplementation(async (_owner, work) =>
    work({ $queryRaw: mocks.query, $executeRaw: mocks.execute }),
  );
  mocks.query.mockImplementation(
    async (parts: TemplateStringsArray, ...values: unknown[]) => {
      const sql = parts.join(" ");
      steps.push({ sql, values });
      return sql.includes("pg_advisory_xact_lock")
        ? [{ locked: "" }]
        : sql.includes("from expression.communities")
          ? [{ slug: "movie" }]
          : [{ participating }];
    },
  );
  mocks.execute.mockImplementation(
    async (parts: TemplateStringsArray, ...values: unknown[]) => {
      steps.push({ sql: parts.join(" "), values });
      return 1;
    },
  );
});

it("locks only the authenticated owner's matching transaction before any read or write", async () => {
  const genres = ["Drama", "Music", "Comedy"] as const;
  expect(
    await saveDiscovery(owner, { action: "match", genres: [...genres] }),
  ).toEqual({
    ok: true,
  });
  expect(mocks.asViewer).toHaveBeenCalledWith(owner, expect.any(Function));
  expect(steps).toHaveLength(4);
  expect(steps[0]).toMatchObject({
    sql: expect.stringContaining("pg_catalog.pg_advisory_xact_lock"),
    values: [],
  });
  expect(steps[0].sql).toContain(
    "'nerdo:discovery:match:' || auth.uid()::text",
  );
  expect(steps[0].sql).toContain("::text as locked");
  expect(steps[1].sql).toContain("expression.members");
  expect(steps[2].sql).toContain(
    "delete from expression.match_genres where owner = auth.uid()",
  );
  expect(steps[3].sql).toContain("with ordinality");
  expect(steps[3].values).toEqual([JSON.stringify(genres)]);
});

it("uses the same transaction lock when opting out and writes no picks", async () => {
  await saveDiscovery(owner, { action: "match", genres: [] });
  expect(steps).toHaveLength(3);
  expect(steps[0].sql).toContain("pg_advisory_xact_lock");
  expect(steps[1].sql).toContain("expression.members");
  expect(steps[2].sql).toContain("delete from expression.match_genres");
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});

it("cannot modify picks if participation is missing or lock acquisition fails", async () => {
  participating = false;
  await expect(
    saveDiscovery(owner, { action: "match", genres: ["Drama"] }),
  ).rejects.toBeInstanceOf(ApiError);
  expect(mocks.execute).not.toHaveBeenCalled();
  expect(steps).toHaveLength(2);
  participating = true;
  mocks.query.mockRejectedValueOnce(new Error("lock timeout"));
  await expect(
    saveDiscovery(owner, { action: "match", genres: [] }),
  ).rejects.toThrow("lock timeout");
  expect(mocks.execute).not.toHaveBeenCalled();
});

it.each(["join", "leave"] as const)(
  "does not acquire the matching lock for community %s",
  async (action) => {
    expect(await saveDiscovery(owner, { action, community: "movie" })).toEqual({
      ok: true,
    });
    expect(steps).toHaveLength(action === "join" ? 3 : 2);
    expect(steps[0].sql).toContain("expression.members");
    expect(steps.at(-1)?.sql).toContain("expression.community_joins");
    expect(
      steps.every((step) => !step.sql.includes("pg_advisory_xact_lock")),
    ).toBe(true);
  },
);

it("loads only the authenticated owner's joined topics for the Feed dropdown", async () => {
  mocks.query.mockResolvedValueOnce([{ topic: "album" }, { topic: "movie" }]);
  expect(await joinedCommunitiesFor(owner)).toEqual(["album", "movie"]);
  expect(mocks.asViewer).toHaveBeenCalledWith(owner, expect.any(Function));
  expect(mocks.execute).not.toHaveBeenCalled();
  expect(mocks.query).toHaveBeenCalledTimes(1);
  expect(mocks.query.mock.calls[0][0].join(" ")).toContain("owner=auth.uid()");
});
