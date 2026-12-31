"use client";
import Link from "next/link";
import { AlbumRatingPanel } from "./album-rating";
import { RelatedPosts } from "./related-posts";
import { Remote } from "./remote";
import {
  historicalAlbum,
  type HistoricalAlbum,
} from "@/modules/historical-album-contract";
import { itunesHref } from "./music-results";

export function HistoricalMusic({
  kind,
  id,
}: {
  kind: "artist" | "album";
  id: string;
}) {
  const label = kind === "artist" ? "Artist" : "Album";
  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">
          Historical catalogue reference
        </p>
        {kind === "album" ? (
          <Remote<HistoricalAlbum>
            path={"music/legacy-album?" + new URLSearchParams({ id })}
            loading={<h1>{label}</h1>}
            failureDisclosure="Stored album information temporarily unavailable"
          >
            {(data) => {
              const value = historicalAlbum.safeParse(data).data;
              return (
                <>
                  <h1>{value?.name ?? label}</h1>
                  {(value?.editions ?? []).map((edition) => (
                    <Link
                      prefetch={false}
                      className="block py-2 font-bold underline"
                      key={edition}
                      href={itunesHref("album", edition)}
                    >
                      Open linked Apple edition {edition}
                    </Link>
                  ))}
                </>
              );
            }}
          </Remote>
        ) : (
          <h1>{label}</h1>
        )}
        <p>
          This link remains available for historical posts and ratings. Explore
          current catalogue details in Discover.
        </p>
        <Link
          prefetch={false}
          className="inline-flex min-h-11 items-center font-bold underline"
          href={
            "/catalog?kind=" + (kind === "artist" ? "artist" : "release-group")
          }
        >
          Search iTunes
        </Link>
        <a
          className="block py-2 underline"
          href={
            "https://musicbrainz.org/" +
            (kind === "artist" ? "artist" : "release-group") +
            "/" +
            id
          }
          referrerPolicy="no-referrer"
        >
          View historical MusicBrainz record
        </a>
      </header>
      {kind === "album" && (
        <AlbumRatingPanel source={{ provider: "musicbrainz", id }} />
      )}
      <RelatedPosts kind={kind} id={id} />
    </section>
  );
}
