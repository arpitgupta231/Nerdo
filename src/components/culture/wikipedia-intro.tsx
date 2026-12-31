"use client";
import { useEffect, useState } from "react";
import {
  wikipediaArtistData,
  wikipediaLicense,
  type WikipediaIntro,
} from "@/modules/wikipedia-contract";
import type { CatalogMetadata } from "@/providers/catalog-wikidata";
import { WikidataDescription } from "./catalog-description";

export function ArtistIntroduction({
  id,
  fallback,
}: {
  id: string;
  fallback: CatalogMetadata | null;
}) {
  const [result, setResult] = useState<WikipediaIntro>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          "/api/v1/music/wikipedia-artist?" + new URLSearchParams({ id }),
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) return;
        const body = await response.json();
        const intro = wikipediaArtistData.safeParse(body?.data).data?.intro;
        if (intro?.artistId === id && !controller.signal.aborted)
          setResult(intro);
      } catch {
        /* Optional encyclopedia enrichment never blocks catalogue details. */
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id]);
  if (result?.artistId !== id)
    return (
      <>
        <WikidataDescription result={fallback} />
        {fallback?.description && fallback.wikipedia && (
          <a
            className="block min-h-8 font-semibold underline text-sm"
            href={fallback.wikipedia}
            referrerPolicy="no-referrer"
          >
            Read about the artist on Wikipedia
          </a>
        )}
      </>
    );
  return <WikipediaExcerpt intro={result} />;
}

export function WikipediaExcerpt({ intro: result }: { intro: WikipediaIntro }) {
  return (
    <div
      aria-live="polite"
      className="mt-3 max-w-prose border-l-2 border-primary pl-3"
    >
      <p className="leading-relaxed wrap-anywhere">{result.text}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        Wikipedia contributors ·{" "}
        <a
          className="underline"
          href={result.article}
          referrerPolicy="no-referrer"
        >
          {result.title}
        </a>
        {" · "}
        <a
          className="underline"
          href={"https://en.wikipedia.org/w/index.php?oldid=" + result.revision}
          referrerPolicy="no-referrer"
        >
          Source revision
        </a>
        {" · "}
        <a
          className="underline"
          href={wikipediaLicense}
          referrerPolicy="no-referrer"
        >
          CC BY-SA 4.0
        </a>
        {" · "}
        Shortened plain-text excerpt; formatting changed.
      </p>
    </div>
  );
}
