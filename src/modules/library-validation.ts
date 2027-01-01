import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { reviewRoute } from "./feed-contract";

const id = z.uuid();
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((s) => !s.includes("\0"));
const name = text(80).min(1);
const page = z
  .string()
  .regex(/^[1-9]\d{0,5}$/)
  .transform(Number)
  .default(1);
const listOptions = {
  page,
  media: z.enum(["movie", "tv", "album"]).optional(),
  sort: z.enum(["recent", "oldest", "highest", "lowest", "title"]).optional(),
};
const listQuery = z.strictObject({
  view: z
    .enum([
      "all",
      "diary",
      "favourites",
      "watchlist",
      "ratings",
      "reviews",
      "collections",
    ])
    .default("diary"),
  ...listOptions,
});
const collectionQuery = z.strictObject({
  view: z.literal("collection"),
  collectionId: id,
  ...listOptions,
});
export const byId = z.strictObject({ id });
const query = z.union([byId, listQuery, collectionQuery]);
export function libraryQuery(request: Request) {
  const params = new URL(request.url).searchParams;
  const input = Object.fromEntries(params);
  const parsed = query.safeParse(input);
  if (!parsed.success || params.size !== Object.keys(input).length)
    throw new ApiError(400, "invalid_request", "Check the library filters.");
  return parsed.data;
}
const diaryDate = z.iso
  .date()
  .refine(
    (value) =>
      value >= "0001-01-01" &&
      value <= new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
const ratingValue = z.number().min(0.5).max(5).multipleOf(0.5).nullable();
export const activityPatch = z
  .strictObject({
    rating: ratingValue.optional(),
    review: text(5000).min(1).nullable().optional(),
    repeatOn: diaryDate.nullable().optional(),
    reviewAudience: reviewRoute.optional(),
    previousReviewAudience: reviewRoute.optional(),
    spoiler: z.boolean().optional(),
    favourite: z.boolean().optional(),
    watchlist: z.boolean().optional(),
  })
  .refine(
    (v) =>
      (v.rating !== undefined ||
        v.review !== undefined ||
        v.favourite !== undefined ||
        v.watchlist !== undefined) &&
      (v.repeatOn === undefined || typeof v.review === "string") &&
      (v.reviewAudience === undefined || typeof v.review === "string") &&
      (v.previousReviewAudience === undefined ||
        v.reviewAudience !== undefined) &&
      (v.spoiler === undefined || v.review !== undefined) &&
      !(v.review === null && v.spoiler),
  );
export const entryPatch = activityPatch.safeExtend({ id });
export const logEntry = z.strictObject({
  id,
  date: diaryDate,
  note: text(1000).default(""),
});
export const newCollection = z.strictObject({ name });
export const renameCollection = z.strictObject({ id, name });
export const membership = z.strictObject({
  id,
  titleId: id,
  included: z.boolean(),
});

export type LibraryQuery = z.output<typeof query>;
export type EntryPatch = z.output<typeof entryPatch>;
export type LogEntry = z.output<typeof logEntry>;
export type Membership = z.output<typeof membership>;
