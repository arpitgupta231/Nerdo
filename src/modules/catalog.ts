import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api/http";
import { tmdb } from "@/integrations/tmdb/catalog";
import { catalogQuery, type CatalogProvider } from "./catalog-contract";
import { lookupTitle, storeTitles } from "./catalog-store";
import { slidingLimit } from "./catalog-limit";

const admit = slidingLimit(60, 1000);
export async function listCatalog(
  params: URLSearchParams,
  provider: CatalogProvider = tmdb,
) {
  admit();
  const parsed = catalogQuery.safeParse(Object.fromEntries(params));
  if (!parsed.success || new Set(params.keys()).size !== params.size)
    throw new ApiError(400, "invalid_request", "Invalid catalogue query.");
  const { items, page, pages } = await provider.list(parsed.data);
  return {
    items: items.length ? await storeTitles(items, provider.name) : [],
    page,
    pages,
  };
}
export async function catalogDetail(
  id: string,
  provider: CatalogProvider = tmdb,
) {
  admit();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success)
    throw new ApiError(400, "invalid_request", "Invalid title ID.");
  const existing = await lookupTitle(parsed.data, provider.name);
  if (!existing) throw new ApiError(404, "not_found", "Title not found.");
  const input = await provider.detail(existing.title.kind, existing.externalId);
  const [stored] = await storeTitles([input], provider.name);
  if (!stored || stored.id !== existing.title.id)
    throw new ApiError(503, "unavailable", "Could not refresh title.");
  return stored;
}
