import { headers } from "next/headers";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Rule } from "@/components/ui/editorial";
import { via } from "@/lib/return-route";
import { connectedUntil, localClient, session } from "@/modules/spotify";
import Recent from "./recent";

export const metadata = {
  title: "Recently played",
  referrer: "same-origin" as const,
};
export default async function Spotify({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string; disconnected?: string }>;
}) {
  const enabled = localClient(await headers());
  const key = enabled ? await session().catch(() => undefined) : undefined;
  const until = key ? connectedUntil(key) : undefined;
  const { failed, disconnected } = await searchParams;
  return (
    <section
      aria-labelledby="spotify-heading"
      className="mx-auto w-full max-w-xl space-y-7 wrap-anywhere sm:space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="https://open.spotify.com/"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center"
        >
          <Image
            src="/spotify-black.png"
            alt="Spotify"
            width={124}
            height={34}
            unoptimized
          />
        </a>
        <span className="text-xs font-bold uppercase tracking-widest">
          Private preview
        </span>
      </div>
      <Rule />
      <h1 id="spotify-heading" className="text-4xl sm:text-5xl">
        Recently played<span className="text-primary">.</span>
      </h1>
      <p>
        See up to 10 recent tracks, only when you ask. Nerdo never saves your
        listening history or uses it for Taste or Feed.
      </p>
      {!enabled ? (
        <p className="border-l-4 border-primary pl-4">
          Spotify is disabled. This preview needs a local development server on
          127.0.0.1 and a Spotify client ID.
        </p>
      ) : !key ? (
        <Link
          className="inline-flex min-h-11 items-center underline"
          href={via("/login", "/spotify")}
        >
          Sign in with a completed Nerdo profile
        </Link>
      ) : (
        <>
          {until ? (
            <Recent until={until} />
          ) : (
            <>
              {failed && (
                <p role="alert">
                  {failed === "denied"
                    ? "Permission declined. No tracks were loaded."
                    : "Couldn’t finish connecting. Start again here in the same browser."}
                </p>
              )}
              {disconnected && (
                <p role="status">Spotify disconnected from this session.</p>
              )}
              <p className="text-sm">
                Spotify will ask to read your recently played tracks (
                <code>user-read-recently-played</code>). No playback or editing
                permissions.
              </p>
              <form action="/spotify/local?action=connect" method="post">
                <Button>Connect Spotify</Button>
              </form>
            </>
          )}
          <Rule />
          <p className="text-sm leading-relaxed">
            Access lasts up to one hour. Disconnect clears this session’s
            access. To revoke permission at Spotify,{" "}
            <a
              className="font-bold underline"
              href="https://www.spotify.com/account/apps/"
              rel="noreferrer"
            >
              remove Nerdo from your apps
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}
