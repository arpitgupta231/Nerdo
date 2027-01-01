import { afterEach, expect, it, vi } from "vitest";
import { GET, PATCH } from "@/app/api/v1/library/route";
import { POST as log } from "@/app/api/v1/library/diary/route";
import { PUT as include } from "@/app/api/v1/library/collections/route";
import {
  entryPatch,
  libraryQuery,
  logEntry,
  newCollection,
} from "./library-validation";
import { ApiError } from "@/lib/api/http";
import type { Prisma } from "@/generated/prisma/client";

const owner = "3ce9f73e-5eb0-45dc-90d6-016a1aee2ffd";
const id = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";
const url = "https://example.test/api/v1/library";
const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  identity: vi.fn(),
  asViewer: vi.fn(),
  findUnique: vi.fn(),
  query: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/client", () => ({ identity: mocks.identity }));
vi.mock("@/lib/database", () => ({ asViewer: mocks.asViewer }));

function member(onboarded = true) {
  mocks.identity.mockResolvedValue({ user: { id: owner } });
  mocks.findUnique.mockResolvedValue(onboarded ? { id: owner } : null);
  mocks.asViewer.mockImplementation((_user, work) =>
    work({ profile: { findUnique: mocks.findUnique }, $queryRaw: mocks.query }),
  );
}
function json(method: string, payload: unknown) {
  return new Request(url, {
    method,
    body: JSON.stringify(payload),
    headers: { "content-type": "application/json" },
  });
}
afterEach(() => vi.resetAllMocks());

it("allows all ten half-star values and clearing, rejects other scales", () => {
  for (let n = 1; n <= 10; n++)
    expect(entryPatch.parse({ id, rating: n / 2 }).rating).toBe(n / 2);
  expect(entryPatch.parse({ id, rating: null }).rating).toBeNull();
  for (const rating of [0, -1, 5.5, 1.1, "4"])
    expect(entryPatch.safeParse({ id, rating }).success).toBe(false);
});
it("keeps spoiler and review writes consistent", () => {
  expect(
    entryPatch.parse({ id, review: " Hello ", spoiler: true }).review,
  ).toBe("Hello");
  for (const input of [
    { repeatOn: "2025-01-01", rating: 4 },
    { repeatOn: null, review: null },
    { repeatOn: "9999-12-31", review: "Hello" },
    { repeatOn: true, review: "Hello" },
    { spoiler: true },
    { review: null, spoiler: true },
    { review: " " },
    { review: "a".repeat(5001) },
    { reviewAudience: "members", rating: 4 },
    { reviewAudience: "members", review: null },
    { reviewAudience: "everyone", review: "draft" },
    { reviewAudience: "community:feed", review: "draft" },
    { reviewAudience: "community:", review: "draft" },
    { reviewAudience: "followers", rating: 4 },
    { previousReviewAudience: "members", review: "draft" },
    {
      previousReviewAudience: "unknown",
      reviewAudience: "members",
      review: "draft",
    },
    {},
  ])
    expect(entryPatch.safeParse({ id, ...input }).success).toBe(false);
});
it("rejects invalid diary dates and blank collection names", () => {
  for (const date of ["2025-02-29", "9999-01-01", "2020-04-01T12:00:00Z"])
    expect(logEntry.safeParse({ id, date }).success).toBe(false);
  expect(logEntry.parse({ id, date: "2024-02-29" }).note).toBe("");
  expect(newCollection.safeParse({ name: " " }).success).toBe(false);
});
it("uses strict, paginated filters", () => {
  expect(libraryQuery(new Request(url))).toEqual({ view: "diary", page: 1 });
  for (const q of [
    "view=collection",
    "view=foo",
    "page=0",
    "page=1&page=2",
    "user_id=" + owner,
    "id=" + id + "&page=1",
  ])
    expect(() => libraryQuery(new Request(url + "?" + q))).toThrow(ApiError);
});
it("rejects forged ownership fields before writes", async () => {
  for (const response of [
    await PATCH(json("PATCH", { id, rating: 5, user_id: owner })),
    await log(json("POST", { id, date: "2024-04-01", owner })),
    await include(
      json("PUT", { id, titleId: id, included: true, userId: owner }),
    ),
  ])
    expect(response.status).toBe(400);
  expect(mocks.asViewer).not.toHaveBeenCalled();
});
it("requires a completed profile", async () => {
  member(false);
  expect((await GET(new Request(url))).status).toBe(403);
  expect(mocks.query).not.toHaveBeenCalled();
});
it("uses the verified viewer and sends only the requested updates", async () => {
  member();
  const review = "It's great!";
  mocks.query
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { rating: 4, review, favourite: true, watchlist: false, spoiler: false },
    ])
    .mockResolvedValueOnce([{ average: 4, ratingCount: 1 }]);
  const response = await PATCH(
    json("PATCH", { id, review, reviewAudience: "mutuals" }),
  );
  expect(response.status).toBe(200);
  expect((await response.json()).data).toMatchObject({
    average: 4,
    ratingCount: 1,
  });
  expect(mocks.asViewer).toHaveBeenCalledWith(owner, expect.any(Function));
  expect(mocks.revalidatePath.mock.calls.flat()).toEqual(
    expect.arrayContaining(["/profile", "/library", "/taste", "/feed"]),
  );
  expect(mocks.query.mock.calls[0]).toContain("mutuals");
  const args = mocks.query.mock.calls[1];
  expect(args).toContain(review);
  const updates = (args.at(-1) as Prisma.Sql).text;
  expect(updates).toContain("review=excluded.review");
  expect(updates).not.toContain("rating=");
});
it("returns 404 for a missing or inaccessible collection", async () => {
  member();
  mocks.query.mockResolvedValue([]);
  const response = await include(
    json("PUT", { id, titleId: id, included: true }),
  );
  expect(response.status).toBe(404);
  expect(mocks.query).toHaveBeenCalledTimes(1);
});
