import "server-only";
import { catalogRows } from "@/lib/database";
import type { CatalogTitle, ScreenMetadata } from "./catalog-contract";

export async function storeTitles(
  items: ScreenMetadata[],
  provider = "tmdb",
): Promise<CatalogTitle[]> {
  const classifications = new Map<string, "anime">();
  const metadata = items.map(({ classification, ...item }) => {
    if (classification)
      classifications.set(item.kind + ":" + item.externalId, classification);
    return item;
  });
  const rows = await catalogRows(provider, metadata);
  return rows.map(({ title, externalId }) => {
    const classification = classifications.get(title.kind + ":" + externalId);
    return classification ? { ...title, classification } : title;
  });
}
export async function lookupTitle(id: string, provider = "tmdb") {
  return (await catalogRows(provider, id))[0] ?? null;
}
