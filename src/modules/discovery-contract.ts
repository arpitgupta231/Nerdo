import { z } from "zod";

export const communities = ["movie", "tv", "album", "artist"] as const;
export const genres = [
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Family",
  "Fantasy",
  "History",
  "Horror",
  "Music",
  "Mystery",
  "Romance",
  "Science Fiction",
  "Thriller",
  "War",
  "Western",
] as const;

export const community = z.enum(communities);
const genre = z.enum(genres);
const picks = z.array(genre).max(5);

export const discoveryCommand = z.union([
  z.strictObject({ action: z.enum(["join", "leave"]), community }),
  z.strictObject({
    action: z.literal("match"),
    genres: picks.refine((items) => new Set(items).size === items.length),
  }),
]);

export const discoveryData = z.strictObject({
  participating: z.boolean(),
  communities: z.array(community).max(communities.length),
  genres: picks,
  matches: z
    .array(
      z.strictObject({
        id: z.uuid(),
        handle: z.string(),
        shared: picks.min(1),
      }),
    )
    .max(20),
});

export type Community = z.infer<typeof community>;
export type Genre = z.infer<typeof genre>;
export type Discovery = z.infer<typeof discoveryData>;
export type DiscoveryCommand = z.infer<typeof discoveryCommand>;
