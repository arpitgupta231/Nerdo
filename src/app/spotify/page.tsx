import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import { connected, localClient, session } from "@/modules/spotify";
import Recent from "./recent";
export default async function Spotify({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string }>;
}) {
  const enabled = localClient(await headers());
  const key = enabled ? await session().catch(() => undefined) : undefined;
  const active = key && connected(key);
  return (
    <section
      aria-labelledby="spotify-heading"
      className="mx-auto w-full max-w-xl space-y-6"
    >
      <p className="text-sm font-bold uppercase tracking-widest">
        Spotify · Private preview
      </p>
      <h1 id="spotify-heading" className="text-4xl font-bold">
        Recently played
      </h1>
      <p>
        See your last 10 plays on demand. Nerdo keeps no listening history and
        leaves your Taste profile unchanged.
      </p>
      {(await searchParams).failed && (
        <p role="alert">Spotify couldn’t connect. Please try again.</p>
      )}
      {!enabled ? (
        <p>
          Spotify is disabled. This preview requires local development on
          127.0.0.1 and a Spotify client ID.
        </p>
      ) : !key ? (
        <a className="underline" href="/login">
          Sign in and complete your profile, then return here.
        </a>
      ) : (
        <>
          {active && <Recent />}
          <form
            action={
              "/spotify/local?action=" + (active ? "disconnect" : "connect")
            }
            method="post"
          >
            <Button variant={active ? "outline" : "default"}>
              {active ? "Disconnect Spotify" : "Connect Spotify"}
            </Button>
          </form>
          <p className="text-sm">
            Access lasts up to one hour. Disconnect clears this session’s
            access. To revoke permission entirely, remove Nerdo in your Spotify
            account settings.
          </p>
        </>
      )}
    </section>
  );
}
