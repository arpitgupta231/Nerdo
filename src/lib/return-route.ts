import { community, mediaKind } from "@/modules/discovery-contract";
import { attachment, feedQuery } from "@/modules/feed-contract";

// Only known page paths. Re-encode queries and never accept an authority or an auth route.
export function destination(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    /[\\#]|\p{Cc}/u.test(value)
  )
    return;
  if (value === "/profile?view=matching") return "/taste?view=matching";
  if (value === "/profile?view=posts" || value === "/taste?view=matching")
    return value;
  const path = value.split("?")[0];
  if (/^\/u\/[a-z0-9_]{3,24}\/taste$/.test(value)) return value;
  if (value === "/profile/privacy") return value;
  if (/^\/u\/[a-z0-9_]{3,24}$/.test(path) || path === "/profile") {
    const params = new URLSearchParams(value.slice(path.length + 1));
    const view = params.get("view");
    if (!params.size) return path;
    if (
      view === "posts" &&
      path.startsWith("/u/") &&
      params.size === 1 &&
      params.getAll("view").length === 1
    )
      return path + "?view=posts";
    if (view !== "followers" && view !== "following") return;
    const after = params.get("after");
    for (const key of params.keys())
      if (!["view", "after"].includes(key) || params.getAll(key).length !== 1)
        return;
    if (after !== null && !/^[a-z0-9_]{3,24}$/.test(after)) return;
    return path + "?" + params;
  }
  const communityPath = path.startsWith("/communities/");
  if (
    communityPath &&
    !community.safeParse(path.slice("/communities/".length)).success
  )
    return;
  // Resume the same album after login, dropping optional navigation context.
  if (
    /^\/catalog\/music\/itunes\/album\/[1-9]\d{0,15}$/.test(path) ||
    /^\/catalog\/music\/album\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      path,
    )
  )
    return path;
  if (
    !communityPath &&
    !/^\/(catalog(\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|communities|feed(\/communities)?|library|taste|spotify|profile\/edit)$/.test(
      path,
    )
  )
    return;
  const query = new URLSearchParams(value.slice(path.length + 1));
  const allowed =
    path === "/feed"
      ? ["kind", "id", "community", "following", "media"]
      : communityPath
        ? ["kind", "id", "before", "last"]
        : path === "/catalog"
          ? ["kind", "section", "q", "page"]
          : path === "/library"
            ? ["view", "collectionId", "page", "media", "sort"]
            : path.startsWith("/catalog/")
              ? ["from"]
              : [];
  for (const key of query.keys())
    if (!allowed.includes(key) || query.getAll(key).length !== 1) return;
  if (path === "/library") {
    if (
      query.has("media") &&
      !["movie", "tv", "album"].includes(query.get("media")!)
    )
      return;
    if (
      query.has("sort") &&
      !["recent", "oldest", "highest", "lowest", "title"].includes(
        query.get("sort")!,
      )
    )
      return;
  }
  if (path === "/feed") {
    if (query.has("following") && query.get("following") !== "yes") return;
    if (
      query.has("community") &&
      (query.has("following") || query.has("media"))
    )
      return;
    if (
      query.has("community") &&
      !community.safeParse(query.get("community")).success
    )
      return;
    if (query.has("media") && !mediaKind.safeParse(query.get("media")).success)
      return;
    if (
      (query.has("kind") || query.has("id")) &&
      !attachment.safeParse({ kind: query.get("kind"), id: query.get("id") })
        .success
    )
      return;
  }
  if (communityPath) {
    if (
      (query.has("kind") || query.has("id")) &&
      !attachment.safeParse({ kind: query.get("kind"), id: query.get("id") })
        .success
    )
      return;
    if (
      !feedQuery.safeParse({
        community: path.slice("/communities/".length),
        before: query.get("before") ?? undefined,
        last: query.get("last") ?? undefined,
      }).success
    )
      return;
  }
  return path + (query.size ? "?" + query : "");
}
export function via(path: string, value: unknown) {
  const target = destination(value);
  return target ? path + "?returnTo=" + encodeURIComponent(target) : path;
}
export function catalogBack(value: unknown) {
  const target = destination(value);
  return target?.startsWith("/catalog?") ? target : "/catalog";
}
