import { z } from "zod";
import { attachment, audience, postReview } from "./feed-contract";

// Exact canonical identifiers only: a Nerdo screen UUID, or the MusicBrainz
// artist/release-group UUID, or an exact iTunes artist/edition identifier.
export const relatedPostsQuery = attachment;

export const relatedPostsData = z.object({
  posts: z
    .array(
      z.object({
        id: z.uuid(),
        author: z.uuid(),
        handle: z.string(),
        body: z.string(),
        review: postReview.nullish(),
        created: z.iso.datetime(),
        audience,
      }),
    )
    .max(10),
});

export type RelatedPostsQuery = z.infer<typeof relatedPostsQuery>;
export type RelatedPostsData = z.infer<typeof relatedPostsData>;
