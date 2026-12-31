import "server-only";
import { z } from "zod";
import { itunesId } from "@/modules/itunes-contract";
import {
  geniusArtistLink,
  geniusArtistSlug,
  type GeniusEnrichment,
} from "@/modules/genius-contract";
import { resolveGeniusArtist, type GeniusIdentity } from "./genius-identity";
import {
  providerGate,
  ProviderAdmissionError,
  retryDelay,
  type ProviderGate,
} from "@/integrations/music/provider-limit";

const rawArtist = z.object({
  meta: z.object({ status: z.literal(200) }),
  response: z.object({
    artist: z.object({
      id: z.number().int().positive().refine(Number.isSafeInteger),
      url: z.string(),
    }),
  }),
});

export function geniusToken(
  settings: Record<string, string | undefined> = process.env,
) {
  if (
    settings.NERDO_ENABLE_GENIUS_LINKS !== "true" ||
    settings.NERDO_GENIUS_TERMS_REVIEWED !== "true"
  )
    return;
  const token = settings.GENIUS_ACCESS_TOKEN;
  return token && /^[!-~]{16,2048}$/.test(token) ? token : undefined;
}
export function geniusEnabled() {
  return !!geniusToken();
}

// No response cache: no verified Genius data-retention license. Coalesce
// identical in-flight requests and use one shared, owner-fenced provider slot.
export function createGenius(
  settings: () => Record<string, string | undefined> = () => process.env,
  fetcher: typeof fetch = (...args) => fetch(...args),
  resolve: (appleId: string) => Promise<GeniusIdentity | null> = (appleId) =>
    resolveGeniusArtist(appleId, fetcher),
  shared: () => ProviderGate | undefined = providerGate,
) {
  let pending: { id: string; promise: Promise<GeniusEnrichment> } | undefined;
  let pausedUntil = 0;
  async function read(
    appleId: string,
    token: string,
  ): Promise<GeniusEnrichment> {
    let lease: Awaited<ReturnType<ProviderGate["music"]>> | undefined;
    let pause = 60000;
    try {
      const gate = shared();
      // Enabling on a public deployment requires a distributed budget. A
      // knowingly isolated local/Preview test may use the process limiter.
      if (!gate && settings().VERCEL_ENV === "production")
        return { status: "unavailable" };
      lease = await gate?.music("genius");
      const identity = await resolve(appleId);
      if (
        !identity ||
        !itunesId.safeParse(identity.id).success ||
        !geniusArtistSlug.safeParse(identity.slug).success
      )
        return { status: "unlinked" };
      // The documented artist-detail API is kept disabled until provider
      // terms, current endpoint documentation and credentials are reviewed.
      const response = await fetcher(
        new URL("https://api.genius.com/artists/" + identity.id),
        {
          headers: {
            Authorization: "Bearer " + token,
            Accept: "application/json",
          },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(6000),
        },
      );
      if (!response.ok || response.headers.has("retry-after")) {
        pause = retryDelay(response.headers.get("retry-after"), 60000);
        await response.body?.cancel();
        return { status: "unavailable" };
      }
      const artist = rawArtist.safeParse(await response.json()).data?.response
        .artist;
      const link =
        artist && String(artist.id) === identity.id
          ? geniusArtistLink(artist.url, identity.slug)
          : null;
      return link ? { status: "ready", link } : { status: "unlinked" };
    } catch (error) {
      if (error instanceof ProviderAdmissionError)
        pause = Math.max(pause, error.retryAfter * 1000);
      return { status: "unavailable" };
    } finally {
      pausedUntil = Date.now() + pause;
      try {
        await lease?.release(pause);
      } catch {
        /* lease expires server-side */
      }
    }
  }
  return (appleId: string): Promise<GeniusEnrichment> => {
    if (!itunesId.safeParse(appleId).success)
      return Promise.resolve({ status: "unlinked" });
    const token = geniusToken(settings());
    if (!token) return Promise.resolve({ status: "disabled" });
    if (pending?.id === appleId) return pending.promise;
    if (pending || Date.now() < pausedUntil)
      return Promise.resolve({ status: "unavailable" });
    const promise = read(appleId, token).finally(() => {
      pending = undefined;
    });
    pending = { id: appleId, promise };
    return promise;
  };
}
export const geniusArtist = createGenius();
