import "server-only";
import { ApiError } from "@/lib/api/http";
import { cachedMusic } from "@/integrations/music/cache";
import { boundedCache } from "@/integrations/tmdb/cache";
import { appleChart, type AppleChart } from "./apple-charts-contract";
import { createAppleCharts } from "@/providers/apple-charts";
const load = createAppleCharts();
// The fixed chart identity is shared via the existing owner-fenced cache.
// Without Redis, one local refresh is allowed per 15-minute window.
const local = boundedCache<AppleChart>(1, 900000);
export function readAlbumChart(params: URLSearchParams) {
  if (params.size)
    throw new ApiError(
      400,
      "invalid_request",
      "This chart has no query parameters.",
    );
  return local("US", () =>
    cachedMusic<AppleChart>(
      {
        request: { source: "apple-chart:US", kind: "album", id: "top-albums" },
        schema: appleChart,
        busy: () =>
          new ApiError(
            503,
            "provider_unavailable",
            "Album chart temporarily unavailable.",
          ),
      },
      load,
    ),
  );
}
