import { ApiError } from "@/lib/api/http";
import { lookupMusic } from "./music-catalog";
import { writeFeed, timeline, participates } from "./feed-repository";
import type { Command, Query } from "./feed-contract";

export function readFeed(me: string, query: Query) {
  return timeline(me, query);
}
export async function changeFeed(me: string, c: Command) {
  if (
    ["follow", "block"].includes(c.action) &&
    "id" in c &&
    c.id.toLowerCase() === me
  )
    throw new ApiError(400, "invalid_request", "Choose another member.");
  if (c.action === "post" && c.attachment && c.attachment.kind !== "title") {
    const { kind, id } = c.attachment;
    if (!(await participates(me)))
      throw new ApiError(
        403,
        "participation_required",
        "Join the feed before posting.",
      );
    const item = await lookupMusic(
      kind === "album" ? "release-group" : "artist",
      id,
    );
    return writeFeed(me, { ...c, attachment: { kind, id: item.id } });
  }
  return writeFeed(me, c);
}
