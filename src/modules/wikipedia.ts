import "server-only";
import { cachedMusic } from "@/integrations/music/cache";
import { boundedCache } from "@/integrations/tmdb/cache";
import { wikipediaArtist, WikipediaUnavailable } from "@/providers/wikipedia";
import { wikipediaIntro, type WikipediaIntro } from "./wikipedia-contract";

const local = boundedCache<WikipediaIntro>(128, 3600000);
export async function readWikipediaArtist(id: string) {
  try {
    const intro = await cachedMusic<WikipediaIntro>(
      {
        request: { source: "wikipedia:en", kind: "artist", id },
        schema: wikipediaIntro.refine((value) => value.artistId === id),
        busy: () => new WikipediaUnavailable(),
      },
      () => local(id, () => wikipediaArtist(id)),
    );
    return { intro };
  } catch {
    return { intro: null };
  }
}
