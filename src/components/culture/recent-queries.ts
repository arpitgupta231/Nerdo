export function recentQueries(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const queries = new Map<string, string>();
  for (const item of values) {
    if (typeof item !== "string") continue;
    const query = item.trim();
    const key = query.toLowerCase();
    if (query && query.length <= 120 && !queries.has(key))
      queries.set(key, query);
    if (queries.size === 7) break;
  }
  return [...queries.values()];
}

export function historyFor(owner: string) {
  const key = "nerdo.recentSearches." + owner;
  const storage = () => (owner === "guest" ? sessionStorage : localStorage);
  function read() {
    try {
      return recentQueries(JSON.parse(storage().getItem(key) ?? "[]"));
    } catch {
      return [];
    }
  }
  function save(items: string[]) {
    try {
      if (items.length) storage().setItem(key, JSON.stringify(items));
      else storage().removeItem(key);
    } catch {
      // Storage may be disabled. Native search should still work.
    }
  }
  return {
    read,
    save,
    remember(query: string) {
      if (query.trim()) save(recentQueries([query, ...read()]));
    },
  };
}
