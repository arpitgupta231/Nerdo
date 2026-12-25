import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { musicBrainz, MusicBrainzError } from "@/providers/musicbrainz";
import { mbid, musicKind, type MusicKind } from "./music-contract";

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
  if ("id" in value) return { item: await lookupMusic(value.kind, value.id) };
  try {
    return {
      items: await musicBrainz.search(value.kind, value.q, value.limit ?? 10),
    };
  } catch (error) {
    mapMusicError(error);
  }
}
