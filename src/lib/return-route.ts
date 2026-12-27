// Only known page paths. Re-encode queries and never accept an authority or an auth route.
export function destination(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    /[\\#]|\p{Cc}/u.test(value)
  )
    return;
  const path = value.split("?")[0];
  if (
    !/^\/(catalog(\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|communities|feed|library|taste|spotify|profile\/edit)$/.test(
      path,
    )
  )
    return;
  const query = new URLSearchParams(value.slice(path.length + 1));
  const allowed =
    path === "/feed"
      ? ["kind", "id", "community"]
      : path === "/catalog"
        ? ["kind", "section", "q", "page"]
        : path === "/library"
          ? ["view", "collectionId", "page"]
          : path.startsWith("/catalog/")
            ? ["from"]
            : [];
  for (const key of query.keys())
    if (!allowed.includes(key) || query.getAll(key).length !== 1) return;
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
