import { z } from "zod";
import { community, mediaKind } from "./discovery-contract";

export const communitySearch = z.strictObject({
  q: z.string().trim().max(120).optional(),
});

export const communityRecord = z.strictObject({
  id: z.uuid(),
  slug: community,
  title: z.string(),
  description: z.string(),
  rules: z.array(z.string()),
  mediaKind: mediaKind.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const communityDirectory = z.strictObject({
  participating: z.boolean(),
  items: z.array(communityRecord).max(200),
  joined: z.array(community),
});

export type CommunityRecord = z.infer<typeof communityRecord>;
export type CommunityDirectory = z.infer<typeof communityDirectory>;

export function communityHref(slug: string) {
  return "/communities/" + encodeURIComponent(slug);
}
