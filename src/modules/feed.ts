import { ApiError } from "@/lib/api/http";
import { readMusicCatalog } from "./music-catalog";
import { writeFeed, timeline, participates } from "./feed-repository";
import { feedQuery, type Command } from "./feed-contract";

export function readFeed(me: string, params: URLSearchParams) {
  const parsed = feedQuery.safeParse(Object.fromEntries(params));
  if (!parsed.success || new Set(params.keys()).size !== params.size)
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
    if (!(await participates(me)))
      throw new ApiError(
        403,
        "participation_required",
        "Join the feed before posting.",
      );
    const result = await readMusicCatalog(
      new URLSearchParams({
        kind: kind === "album" ? "release-group" : "artist",
        id,
      }),
    );
    if (!result.item)
      throw new ApiError(404, "not_found", "Music entry unavailable.");
    return writeFeed(me, { ...c, attachment: { kind, id: result.item.id } });
  }
  return writeFeed(me, c);
}
