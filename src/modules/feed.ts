import { ApiError } from "@/lib/api/http";
import { lookupMusic } from "./music-catalog";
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
    const item = await lookupMusic(
      kind === "album" ? "release-group" : "artist",
      id,
    );
    return writeFeed(me, { ...c, attachment: { kind, id: item.id } });
  }
  return writeFeed(me, c);
}
