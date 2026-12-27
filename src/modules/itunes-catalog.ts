import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { itunes } from "@/providers/itunes";
import { EditionError, type EditionProvider } from "./edition-contract";
import { itunesKind, itunesId, itunesQuery } from "./itunes-contract";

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
        );
      case "unavailable":
        throw new ApiError(
          503,
          "provider_unavailable",
          "iTunes is temporarily unavailable.",
        );
    }
  }
}
