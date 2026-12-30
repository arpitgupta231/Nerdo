import "server-only";
import {
  providerGate,
  ProviderAdmissionError,
  retryDelay,
  retrySeconds,
  type ProviderGate,
} from "@/integrations/music/provider-limit";
import { ApiError } from "@/lib/api/http";
import { getTmdbToken } from "@/lib/env";
import type { ZodType } from "zod";
import { slidingLimit } from "@/modules/catalog-limit";

const admit = slidingLimit(20, 1000);
let pausedUntil = 0;
export class TmdbError extends Error {
  constructor(readonly status: number) {
    super("TMDB returned HTTP " + status);
  }
}

export function createTmdbClient(
  request: typeof fetch = fetch,
  shared: () => ProviderGate | undefined = providerGate,
) {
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
      const remaining = pausedUntil - Date.now();
      if (remaining > 0)
        throw new ApiError(
          429,
          "rate_limited",
          "Please retry shortly.",
          retrySeconds(remaining),
        );
      admit();
      let gate: ProviderGate | undefined;
      try {
        gate = shared();
        await gate?.tmdb();
      } catch (error) {
        if (error instanceof ProviderAdmissionError)
          throw new ApiError(
            error.reason === "busy" ? 429 : 503,
            error.reason === "busy" ? "rate_limited" : "unavailable",
            "Catalogue provider temporarily unavailable. Please retry shortly.",
            error.retryAfter,
          );
        throw error;
      }
      const response = await request(url, {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) {
        const hint = response.headers.get("retry-after");
        if (response.status === 429 || (response.status === 503 && hint)) {
          const pause = retryDelay(hint, response.status === 429 ? 1000 : 5000);
          pausedUntil = Math.max(pausedUntil, Date.now() + pause);
          await gate?.pauseTmdb(pause);
          await response.body?.cancel().catch(() => {});
          throw new ApiError(
            response.status,
            response.status === 429 ? "rate_limited" : "unavailable",
            "Catalogue provider temporarily unavailable. Please retry shortly.",
            retrySeconds(pause),
          );
        }
        await response.body?.cancel().catch(() => {});
        throw new TmdbError(response.status);
      }
      const parsed = schema.safeParse(await response.json());
      if (!parsed.success) throw new Error("Invalid TMDB response");
      return parsed.data;
    },
  };
}
