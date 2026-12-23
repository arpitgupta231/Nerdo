import { ApiError } from "@/lib/api/http";
import { readMusicCatalog } from "./music-catalog";
import { writeFeed, timeline } from "./feed-repository";
import { feedQuery, type Command } from "./feed-contract";

export function readFeed(me: string, params: URLSearchParams) {
  const parsed = feedQuery.safeParse(Object.fromEntries(params));
  if (
    !parsed.success ||
    new Set(params.keys()).size !== params.size ||
    !!parsed.data.before !== !!parsed.data.last
  )
    throw new ApiError(
      400,
      "invalid_request",
      "Check the feed filters and cursor.",
    );
  return timeline(me, parsed.data);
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
    await readMusicCatalog(
      new URLSearchParams({
        kind: kind === "album" ? "release-group" : "artist",
        id,
      }),
    );
  }
  return writeFeed(me, c);
}
