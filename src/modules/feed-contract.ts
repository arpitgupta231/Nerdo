import { z } from "zod";
import { itunesId } from "./itunes-contract";
import { community, mediaKind } from "./discovery-contract";
const id = z.uuid();
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !value.includes("\0"));
export const audience = z.enum(["private", "mutuals", "members", "followers"]);
export const reviewRoute = z.union([
  audience,
  z
    .templateLiteral(["community:", z.string()])
    .refine((v) => community.safeParse(v.slice(10)).success),
]);
export type ReviewRoute = z.infer<typeof reviewRoute>;
export type Audience = z.infer<typeof audience>;
export const postReview = z.object({
  kind: z.enum(["movie", "tv", "album"]),
  rating: z.number().min(0.5).max(5).multipleOf(0.5).nullable(),
  repeat: z.boolean().optional(),
  spoiler: z.boolean(),
  date: z.string().nullable(),
  poster: z.string().nullable(),
  artists: z.array(z.string()),
});
const destination = z.union([z.literal("feed"), community]);
// Keep native iTunes decimal identifiers separate from legacy MusicBrainz UUIDs.
export const attachment = z.union([
  z.strictObject({ kind: z.enum(["title", "album", "artist"]), id }),
  z.strictObject({
    kind: z.enum(["itunes-album", "itunes-artist"]),
    id: itunesId,
  }),
]);
export const feedQuery = z
  .strictObject({
    q: z
      .string()
      .regex(/^[a-z0-9_]{1,24}$/)
      .optional(),
    member: id.optional(),
    following: z.literal("yes").optional(),
    community: community.optional(),
    media: mediaKind.optional(),
    olderReply: id.optional(),
    before: z.iso
      .datetime()
      .refine((v) => !v.startsWith("0000-"))
      .optional(),
    last: id.optional(),
  })
  .refine(
    (q) =>
      !!q.before === !!q.last &&
      !(q.member && q.following) &&
      !(q.community && (q.member || q.following || q.media)) &&
      (!q.olderReply ||
        Object.entries(q).every(
          ([key, value]) => key === "olderReply" || value === undefined,
        )),
  );
export const command = z.union([
  z.strictObject({ action: z.enum(["join", "leave"]) }),
  z.strictObject({
    action: z.enum([
      "follow",
      "unfollow",
      "block",
      "unblock",
      "heart",
      "unheart",
      "delete",
      "removeComment",
    ]),
    id,
  }),
  z
    .strictObject({
      action: z.literal("post"),
      body: text(1500),
      audience,
      destination: destination.optional(),
      attachment: attachment.optional(),
    })
    .refine(
      (post) =>
        !post.destination ||
        post.destination === "feed" ||
        post.audience === "members",
      {
        message: "Community posts must be shared with Members.",
        path: ["audience"],
      },
    ),
  z.strictObject({ action: z.literal("audience"), id, audience }),
  z.strictObject({ action: z.literal("comment"), id, body: text(500) }),
  z.strictObject({
    action: z.enum(["report", "reportComment"]),
    id,
    reason: text(300),
  }),
  z.strictObject({
    action: z.literal("review"),
    id,
    decision: z.enum(["hide", "dismiss"]),
  }),
]);
const person = z.object({
  id,
  handle: z.string(),
  following: z.boolean(),
  mutual: z.boolean(),
});
const entry = z.object({
  id,
  author: id,
  handle: z.string(),
  body: z.string(),
});
export const feedData = z.object({
  me: id,
  joined: z.boolean(),
  communityJoined: z.boolean().optional(),
  staff: z.boolean(),
  people: z.array(person),
  blocks: z.array(id),
  moreReports: z.boolean(),
  reports: z.array(z.object({ id, reason: z.string(), excerpt: z.string() })),
  posts: z.array(
    entry.extend({
      created: z.string(),
      audience,
      review: postReview.nullish(),
      destination: destination.nullable().optional(),
      community: z
        .object({ slug: community, title: z.string() })
        .nullable()
        .optional(),
      hearts: z.number().int(),
      liked: z.boolean(),
      title: z.string().nullable(),
      title_id: id.nullable(),
      music_id: id.nullable(),
      itunes_id: itunesId.nullable().optional(),
      music_kind: z.enum(["album", "artist"]).nullable(),
      moreReplies: z.boolean(),
      comments: z.array(entry),
      commentCount: z.number().int(),
    }),
  ),
  more: z.boolean(),
});
export type Feed = z.infer<typeof feedData>;
export type Command = z.infer<typeof command>;
export type Query = z.infer<typeof feedQuery>;
