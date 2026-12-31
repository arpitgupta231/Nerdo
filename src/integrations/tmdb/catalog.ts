import "server-only";
import { z } from "zod";
import type {
  CatalogProvider,
  CatalogQuery,
  ScreenMetadata,
} from "@/modules/catalog-contract";
import { createTmdbClient, TmdbError } from "./client";
import { boundedCache } from "./cache";
import { ApiError } from "@/lib/api/http";

const genre = z.object({ id: z.number().int(), name: z.string() });
const person = z.object({ name: z.string() });
const credits = z.object({
  cast: z.array(person),
  crew: z.array(
    person.extend({
      id: z.number().int().positive().optional(),
      job: z.string().optional(),
      jobs: z.array(z.object({ job: z.string() })).optional(),
    }),
  ),
});
const entry = z.object({
  id: z.number().int().positive(),
  adult: z.boolean().optional(),
  title: z.string().optional(),
  name: z.string().optional(),
  overview: z.string().nullish(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  genre_ids: z.array(z.number()).optional(),
  genres: z.array(genre).optional(),
  original_language: z.string().nullish().catch(null),
  origin_country: z
    .array(z.string())
    .nullish()
    .transform((value): string[] | null => value ?? [])
    .catch(null),
  credits: credits.optional(),
  aggregate_credits: credits.optional(),
});
const pageSchema = z.object({
  page: z.number().int(),
  total_pages: z.number().int(),
  results: z.array(entry),
});
const genres = boundedCache<Map<number, string>>(2, 86400000);
const pages = boundedCache<Awaited<ReturnType<CatalogProvider["list"]>>>(
  160,
  300000,
);
const details = boundedCache<ScreenMetadata>(400, 3600000);
function image(path: string | null | undefined, size: string) {
  return path && /^\/[\w.-]+\.(jpg|png|webp)$/i.test(path)
    ? "https://image.tmdb.org/t/p/" + size + path
    : null;
}
function convert(
  kind: ScreenMetadata["kind"],
  item: z.output<typeof entry>,
  names?: Map<number, string>,
): ScreenMetadata {
  const people = item.aggregate_credits ?? item.credits;
  const title = kind === "movie" ? item.title : item.name;
  if (!title) throw new Error("Missing title");
  const date = kind === "movie" ? item.release_date : item.first_air_date;
  const credits =
    people?.crew.filter(
      (c) => c.job === "Director" || c.jobs?.some((j) => j.job === "Director"),
    ) ?? [];
  const labels =
    item.genres ??
    item.genre_ids?.flatMap((id) => {
      const name = names?.get(id);
      return name ? [{ id, name }] : [];
    }) ??
    [];
  // Movie lists often omit country. Do not override contrary origin evidence.
  const anime =
    item.original_language === "ja" &&
    item.origin_country !== null &&
    (!item.origin_country.length || item.origin_country.includes("JP")) &&
    (item.genres
      ? item.genres.some(({ id }) => id === 16)
      : item.genre_ids?.includes(16));
  return {
    ...(anime && { classification: "anime" as const }),
    ...(item.original_language &&
      /^[a-z]{2,3}$/.test(item.original_language) && {
        originalLanguage: item.original_language,
      }),
    genreRefs: labels.map(({ id, name }) => ({ id: "tmdb:genre:" + id, name })),
    directorRefs: credits.flatMap(({ id, name }) =>
      id ? [{ id: "tmdb:person:" + id, name }] : [],
    ),
    kind,
    externalId: String(item.id),
    title,
    overview: item.overview ?? "",
    date: z.iso.date().safeParse(date).data ?? null,
    poster: image(item.poster_path, "w500"),
    backdrop: image(item.backdrop_path, "w1280"),
    genres: labels.map((g) => g.name),
    cast: people?.cast.slice(0, 20).map((c) => c.name) ?? [],
    directors: [...new Set(credits.map((c) => c.name))],
  };
}
export function listRequest({ kind, section, q, page }: CatalogQuery) {
  const query: Record<string, string> = {
    page: String(page),
    language: "en-US",
  };
  if (section === "search")
    return {
      path: "search/" + kind,
      query: { ...query, query: q!, include_adult: "false" },
    };
  if (section === "upcoming") {
    const date = kind === "movie" ? "primary_release_date" : "first_air_date";
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    return {
      path: "discover/" + kind,
      query: {
        ...query,
        [date + ".gte"]: tomorrow,
        sort_by: "popularity.desc",
        include_adult: "false",
      },
    };
  }
  return {
    path:
      section === "popular" ? kind + "/popular" : "trending/" + kind + "/week",
    query,
  };
}
async function request<T>(load: () => Promise<T>) {
  try {
    return await load();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof TmdbError) {
      if (e.status === 429)
        throw new ApiError(429, "rate_limited", "Please retry shortly.");
      if (e.status === 404)
        throw new ApiError(404, "not_found", "Title not found.");
    }
    throw new ApiError(503, "unavailable", "Catalogue provider unavailable.");
  }
}
export const tmdb: CatalogProvider = {
  name: "tmdb",
  list(input) {
    const { kind } = input;
    const { path, query } = listRequest(input);
    return pages(JSON.stringify([path, query]), () =>
      request(async () => {
        const client = createTmdbClient();
        const [result, names] = await Promise.all([
          client.get(path, pageSchema, query),
          genres(kind, async () => {
            const result = await client.get(
              "genre/" + kind + "/list",
              z.object({ genres: z.array(genre) }),
              { language: "en-US" },
            );
            return new Map(result.genres.map((g) => [g.id, g.name]));
          }),
        ]);
        const unique = [
          ...new Map(
            result.results.filter((i) => !i.adult).map((i) => [i.id, i]),
          ).values(),
        ];
        return {
          items: unique.map((item) => convert(kind, item, names)),
          page: result.page,
          pages: Math.min(result.total_pages, 500),
        };
      }),
    );
  },
  detail(kind, id) {
    return details(kind + ":" + id, () =>
      request(async () => {
        const item = await createTmdbClient().get(kind + "/" + id, entry, {
          language: "en-US",
          append_to_response:
            kind === "movie" ? "credits" : "aggregate_credits",
        });
        if (item.adult || String(item.id) !== id)
          throw new ApiError(404, "not_found", "Title not found.");
        return convert(kind, item);
      }),
    );
  },
};
