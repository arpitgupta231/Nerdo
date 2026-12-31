import "server-only";
import { z } from "zod";
import {
  wikipediaIntro,
  wikipediaLicense,
  wikipediaTitle,
  shortIntro,
  type WikipediaIntro,
} from "@/modules/wikipedia-contract";
import { itunesId } from "@/modules/itunes-contract";
import { lookupWikidata, type CatalogMetadata } from "./catalog-wikidata";
import {
  providerGate,
  ProviderAdmissionError,
  retryDelay,
  type ProviderGate,
} from "@/integrations/music/provider-limit";
const userAgent = "Nerdo/0.1.0 (supportnerdo@gmail.com)";
const positive = z.number().int().positive().refine(Number.isSafeInteger);
const page = z.object({
  ns: z.literal(0),
  title: z.string(),
  pageid: positive,
  lastrevid: positive,
  pageprops: z.object({
    wikibase_item: z.string(),
    disambiguation: z.unknown().optional(),
  }),
  revisions: z.array(z.object({ revid: positive })).length(1),
  extract: z.string().max(10000),
  redirect: z.unknown().optional(),
  missing: z.unknown().optional(),
});
const responseBody = z.object({
  query: z.object({
    rightsinfo: z.object({ url: z.string() }),
    pages: z.array(page).length(1),
  }),
});
function licensed(url: string) {
  return (
    url === wikipediaLicense ||
    url === "http://creativecommons.org/licenses/by-sa/4.0/"
  );
}

export class WikipediaUnavailable extends Error {}

export async function fetchWikipediaIntro(
  artistId: string,
  match: CatalogMetadata,
  fetcher: typeof fetch = (...args) => fetch(...args),
): Promise<WikipediaIntro> {
  const title = wikipediaTitle(match.wikipedia);
  if (!title || !itunesId.safeParse(artistId).success)
    throw new WikipediaUnavailable();
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    titles: title,
    prop: "extracts|pageprops|revisions|info",
    ppprop: "wikibase_item|disambiguation",
    exintro: "1",
    explaintext: "1",
    exsentences: "2",
    rvprop: "ids",
    rvlimit: "1",
    meta: "siteinfo",
    siprop: "rightsinfo",
    maxlag: "5",
  }).toString();
  const response = await fetcher(url, {
    headers: { Accept: "application/json", "User-Agent": userAgent },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok || response.headers.has("retry-after")) {
    const pause = retryDelay(response.headers.get("retry-after"), 60000);
    await response.body?.cancel();
    throw new ProviderAdmissionError("unavailable", pause);
  }
  const parsed = responseBody.safeParse(await response.json()).data;
  const p = parsed?.query.pages[0];
  if (
    !parsed ||
    !licensed(parsed.query.rightsinfo.url) ||
    !p ||
    p.title !== title ||
    p.pageprops.wikibase_item !== match.itemId ||
    p.pageprops.disambiguation !== undefined ||
    p.missing !== undefined ||
    p.redirect !== undefined ||
    p.lastrevid !== p.revisions[0].revid
  )
    throw new WikipediaUnavailable();
  const text = shortIntro(p.extract);
  if (!text) throw new WikipediaUnavailable();
  return wikipediaIntro.parse({
    artistId,
    itemId: match.itemId,
    title,
    article: match.wikipedia,
    revision: String(p.lastrevid),
    text,
  });
}

export function createWikipediaArtist(
  fetcher: typeof fetch = (...args) => fetch(...args),
  resolve: (id: string) => Promise<CatalogMetadata | null> = (id) =>
    lookupWikidata("artist", id, AbortSignal.timeout(4000), userAgent),
  shared: () => ProviderGate | undefined = providerGate,
) {
  let busy = false,
    pausedUntil = 0;
  return async function load(id: string): Promise<WikipediaIntro> {
    if (busy || Date.now() < pausedUntil || !itunesId.safeParse(id).success)
      throw new WikipediaUnavailable();
    busy = true;
    let pause = 1000;
    let lease: Awaited<ReturnType<ProviderGate["music"]>> | undefined;
    try {
      lease = await shared()?.music("wikipedia");
      const match = await resolve(id);
      if (!match?.wikipedia) {
        pause = 60000;
        throw new WikipediaUnavailable();
      }
      return await fetchWikipediaIntro(id, match, fetcher);
    } catch (error) {
      if (error instanceof ProviderAdmissionError)
        pause = Math.max(60000, error.retryAfter * 1000);
      else pause = 60000;
      throw new WikipediaUnavailable();
    } finally {
      busy = false;
      pausedUntil = Date.now() + pause;
      try {
        await lease?.release(pause);
      } catch {
        /* a failed finish leaves a bounded lease expiry */
      }
    }
  };
}
export const wikipediaArtist = createWikipediaArtist();
