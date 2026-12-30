import { community } from "@/modules/discovery-contract";
import { attachment } from "@/modules/feed-contract";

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
  // Resume the same album after login, dropping optional navigation context.
  if (
    /^\/catalog\/music\/itunes\/album\/[1-9]\d{0,15}$/.test(path) ||
    /^\/catalog\/music\/album\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      path,
    )
  )
    return path;
  if (
    !/^\/(catalog(\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|communities|feed(\/communities)?|library|taste|spotify|profile\/edit)$/.test(
      path,
    )
  )
    return;
  const query = new URLSearchParams(value.slice(path.length + 1));
  const allowed =
    path === "/feed"
      ? ["kind", "id", "community", "following", "media"]
      : path === "/catalog"
        ? ["kind", "section", "q", "page"]
        : path === "/library"
          ? ["view", "collectionId", "page"]
          : path.startsWith("/catalog/")
            ? ["from"]
            : [];
  for (const key of query.keys())
    if (!allowed.includes(key) || query.getAll(key).length !== 1) return;
  if (path === "/feed") {
    if (query.has("following") && query.get("following") !== "yes") return;
    if (
      query.has("community") &&
      (query.has("following") || query.has("media"))
    )
      return;
    for (const key of ["community", "media"])
      if (query.has(key) && !community.safeParse(query.get(key)).success)
        return;
    if (
      (query.has("kind") || query.has("id")) &&
      !attachment.safeParse({ kind: query.get("kind"), id: query.get("id") })
        .success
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
