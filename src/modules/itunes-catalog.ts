import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { cachedMusic } from "@/integrations/music/cache";
import { itunesDetail, itunesSearch } from "@/integrations/music/metadata";
import { itunes } from "@/providers/itunes";
import { EditionError, type EditionProvider } from "./edition-contract";
import {
  itunesKind,
  itunesId,
  itunesQuery,
  type ITunesItem,
  type ITunesDetail,
} from "./itunes-contract";

const request = z.union([
  z.strictObject({
    kind: itunesKind,
    q: itunesQuery,
    limit: z
      .string()
      .regex(/^(?:[1-9]|1\d|20)$/)
      .transform(Number)
      .optional(),
  }),
  z.strictObject({ kind: itunesKind, id: itunesId }),
]);

// Opt in only at the public GET boundary. Internal identity checks must use
// the direct provider and share its existing pacing and cooldown budget.
const busy = () => new EditionError("limited");
const publicProvider: EditionProvider<"itunes"> = {
  lookup(kind, id) {
    return cachedMusic<ITunesDetail>(
      {
        request: { source: "itunes:US", kind, id },
        schema: itunesDetail(kind, id),
        busy,
      },
      () => itunes.lookup(kind, id),
    );
  },
  search(kind, q, limit) {
    return cachedMusic<ITunesItem[]>(
      {
        request: { source: "itunes:US", kind, q, limit },
        schema: itunesSearch(kind, limit),
        busy,
      },
      (incomplete) =>
        itunes.search(kind, q, limit, {
          lookup: publicProvider.lookup,
          incomplete,
        }),
    );
  },
};

export function readPublicITunesCatalog(params: URLSearchParams) {
  return readITunesCatalog(params, publicProvider);
}

export async function readITunesCatalog(
  params: URLSearchParams,
  provider: EditionProvider<"itunes"> = itunes,
) {
  const input = request.safeParse(Object.fromEntries(params));
  if (!input.success || new Set(params.keys()).size !== params.size)
    throw new ApiError(
      400,
      "invalid_request",
      "Choose an artist or album and supply either q or an iTunes ID.",
    );

  const value = input.data;
  try {
    if ("id" in value) {
      const item = await provider.lookup(value.kind, value.id);
      if (
        item.provider !== "itunes" ||
        item.kind !== value.kind ||
        item.id !== value.id
      )
        throw new EditionError("invalid");
      return { item };
    }
    return {
      items: await provider.search(value.kind, value.q, value.limit ?? 10),
    };
  } catch (error) {
    mapITunesError(error);
  }
}

export async function verifyITunesTag(kind: "artist" | "album", id: string) {
  try {
    const item = await itunes.verify(kind, id);
    if (item.provider !== "itunes" || item.kind !== kind || item.id !== id)
      throw new EditionError("invalid");
    return item;
  } catch (error) {
    mapITunesError(error);
  }
}

function mapITunesError(error: unknown): never {
  if (!(error instanceof EditionError)) throw error;
  switch (error.reason) {
    case "missing":
      throw new ApiError(
        404,
        "not_found",
        "Entry not found in the US iTunes catalogue.",
      );
    case "invalid":
      throw new ApiError(
        502,
        "provider_error",
        "iTunes returned an unexpected response.",
      );
    case "limited":
      throw new ApiError(
        429,
        "rate_limited",
        "iTunes requests are paused. Please wait before trying again.",
        error.retryAfter ?? 4,
      );
    case "unavailable":
      throw new ApiError(
        503,
        "provider_unavailable",
        "iTunes is temporarily unavailable.",
        error.retryAfter,
      );
  }
}
