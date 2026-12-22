import "server-only";
import { catalogRows } from "@/lib/database";
import type { TitleInput, Title } from "./culture-types";

export async function storeTitles(
  items: TitleInput[],
  provider = "tmdb",
): Promise<Title[]> {
  return (await catalogRows(provider, items)).map((row) => row.title);
}
export async function lookupTitle(id: string, provider = "tmdb") {
  return (await catalogRows(provider, id))[0] ?? null;
}
