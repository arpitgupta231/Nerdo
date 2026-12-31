import { ApiError } from "@/lib/api/http";
import { verifyITunesTag } from "./itunes-catalog";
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
  if (c.action === "post") {
    const topic = c.destination === "feed" ? undefined : c.destination;
    const music =
      c.attachment && c.attachment.kind !== "title" ? c.attachment : undefined;
    if ((topic || music) && !(await participates(me, topic)))
      throw new ApiError(
        403,
        "participation_required",
        topic
          ? "Join this community before posting."
          : "Join the feed before posting.",
      );
    if (!music) return writeFeed(me, c);
    const { kind, id } = music;
    if (kind === "itunes-album" || kind === "itunes-artist") {
      await verifyITunesTag(kind === "itunes-album" ? "album" : "artist", id);
      return writeFeed(me, c);
    }
    throw new ApiError(
      410,
      "legacy_catalogue",
      "New music tags use iTunes. Existing tags remain available.",
    );
  }
  return writeFeed(me, c);
}
