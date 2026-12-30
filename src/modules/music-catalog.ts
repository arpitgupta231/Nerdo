import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { musicBrainz, MusicBrainzError } from "@/providers/musicbrainz";
import { cachedMusic } from "@/integrations/music/cache";
import { mbDetail, mbSearch } from "@/integrations/music/metadata";
import {
  mbid,
  musicKind,
  type MusicKind,
  type MusicItem,
} from "./music-contract";

const request = z.union([
  z.strictObject({
    kind: musicKind,
    q: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[^\p{Cc}]+$/u),
    limit: z
      .string()
      .regex(/^(?:[1-9]|1\d|20)$/)
      .transform(Number)
      .optional(),
  }),
  z.strictObject({ kind: musicKind, id: mbid }),
]);

function mapMusicError(error: unknown): never {
  if (!(error instanceof MusicBrainzError)) throw error;
  if (error.reason === "missing")
    throw new ApiError(404, "not_found", "Music catalogue entry not found.");
  if (error.reason === "invalid")
    throw new ApiError(
      502,
      "provider_error",
      "MusicBrainz returned an unexpected response.",
    );
  throw new ApiError(
    503,
    "provider_unavailable",
    "MusicBrainz is temporarily unavailable. Try again shortly.",
    error.retryAfter ?? (error.reason === "busy" ? 1 : undefined),
  );
}

export async function lookupMusic(kind: MusicKind, id: string) {
  try {
    return await musicBrainz.lookup(kind, id);
  } catch (error) {
    mapMusicError(error);
  }
}

export async function readMusicCatalog(params: URLSearchParams) {
  const keys = [...params.keys()];
  const input = request.safeParse(Object.fromEntries(params));
  if (keys.length > 3 || new Set(keys).size !== keys.length || !input.success) {
    throw new ApiError(
      400,
      "invalid_request",
      "Choose an artist or release group and supply either q or id.",
    );
  }
  const value = input.data;
  const { kind } = value;
  const busy = () => new MusicBrainzError("busy");
  try {
    // Public reads only. Feed attachment verification still calls lookupMusic directly.
    if ("id" in value) {
      const { id } = value;
      return {
        item: await cachedMusic<MusicItem>(
          {
            request: { source: "musicbrainz", kind, id },
            schema: mbDetail(kind, id),
            busy,
          },
          (skip) => musicBrainz.lookup(kind, id, skip),
        ),
      };
    }
    const { q, limit = 10 } = value;
    return {
      items: await cachedMusic<MusicItem[]>(
        {
          request: { source: "musicbrainz", kind, q, limit },
          schema: mbSearch(kind, limit),
          busy,
        },
        (skip) => musicBrainz.search(kind, q, limit, skip),
      ),
    };
  } catch (error) {
    mapMusicError(error);
  }
}
