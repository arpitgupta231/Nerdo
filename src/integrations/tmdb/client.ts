import "server-only";
import { getTmdbToken } from "@/lib/env";
import type { ZodType } from "zod";
import { slidingLimit } from "@/modules/catalog-limit";

const admit = slidingLimit(20, 1000);
export class TmdbError extends Error {
  constructor(readonly status: number) {
    super("TMDB returned HTTP " + status);
  }
}

export function createTmdbClient(request: typeof fetch = fetch) {
  const token = getTmdbToken();
  return {
    async get<T>(
      path: string,
      schema: ZodType<T>,
      query: Record<string, string> = {},
    ): Promise<T> {
      if (!/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(path))
        throw new Error("Invalid TMDB path");
      const url = new URL("https://api.themoviedb.org/3/" + path);
      url.search = new URLSearchParams(query).toString();
      admit();
      const response = await request(url, {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw new TmdbError(response.status);
      const parsed = schema.safeParse(await response.json());
      if (!parsed.success) throw new Error("Invalid TMDB response");
      return parsed.data;
    },
  };
}
