import { z } from "zod";
import { itunesId } from "./itunes-contract";
export const historicalAlbum = z.strictObject({
  name: z.string().max(2000).nullable(),
  editions: z.array(itunesId).max(10),
});
export type HistoricalAlbum = z.infer<typeof historicalAlbum>;
