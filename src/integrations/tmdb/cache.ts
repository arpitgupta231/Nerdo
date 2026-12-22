import "server-only";

// Cache in-flight requests too. Errors are never retained.
export function boundedCache<T>(limit: number, ttl: number) {
  const entries = new Map<string, { expires: number; promise: Promise<T> }>();
  return (key: string, load: () => Promise<T>) => {
    const cached = entries.get(key);
    if (cached && cached.expires > Date.now()) return cached.promise;
    entries.delete(key);
    if (entries.size >= limit) entries.delete(entries.keys().next().value!);
    const promise = load().catch((error) => {
      if (entries.get(key)?.promise === promise) entries.delete(key);
      throw error;
    });
    entries.set(key, { expires: Date.now() + ttl, promise });
    return promise;
  };
}
