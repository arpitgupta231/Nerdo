import { z } from "zod";
import type { TitleInput } from "./culture-types";
import { screenKind } from "./catalog-identity";

export const catalogQuery = z
  .strictObject({
    kind: screenKind.default("movie"),
    section: z
      .enum(["trending", "popular", "upcoming", "search"])
      .default("trending"),
    q: z.string().trim().min(1).max(120).optional(),
    page: z
      .string()
      .regex(/^[1-9]\d{0,2}$/)
      .transform(Number)
      .pipe(z.number().max(500))
      .default(1),
  })
  .refine(({ section, q }) => (section === "search") === (q !== undefined));
export type CatalogQuery = z.output<typeof catalogQuery>;
export interface CatalogProvider {
  readonly name: string;
  list(
    query: CatalogQuery,
  ): Promise<{ items: TitleInput[]; page: number; pages: number }>;
  detail(kind: TitleInput["kind"], externalId: string): Promise<TitleInput>;
}
