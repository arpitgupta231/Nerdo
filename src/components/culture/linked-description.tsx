"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { MusicItem } from "@/modules/music-contract";
import { readLinkedMetadata } from "@/providers/wikidata";
import { readPortrait, type Portrait } from "@/providers/commons";
import { ArtistHeader } from "./artist-header";

export function LinkedDescription({
  item,
  action,
}: {
  item: MusicItem;
  action?: ReactNode;
}) {
  const { kind, id, wikidataId: qid } = item;
  const [description, setDescription] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<(Portrait & { src: string }) | null>(
    null,
  );
  useEffect(() => {
    if (!qid) return;
    const controller = new AbortController();
    let src: string | undefined;
    // Skip transient mounts when navigating between results.
    const start = setTimeout(async () => {
      let timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const metadata = await readLinkedMetadata(
          kind,
          id,
          qid,
          controller.signal,
        );
        if (!metadata || controller.signal.aborted) return;
        setDescription(metadata.description ?? null);
        if (!metadata.image) return;
        clearTimeout(timeout);
        timeout = setTimeout(() => controller.abort(), 6000);
        const photo = await readPortrait(
          metadata.image,
          qid,
          controller.signal,
        );
        if (photo && !controller.signal.aborted) {
          src = URL.createObjectURL(photo.image);
          setPortrait({ ...photo, src });
        }
      } catch {
        // Missing enrichment leaves the MusicBrainz page intact.
      } finally {
        clearTimeout(timeout);
      }
    }, 150);
    return () => {
      clearTimeout(start);
      controller.abort();
      if (src) URL.revokeObjectURL(src);
    };
  }, [kind, id, qid]);

  return (
    <>
      {kind === "artist" && (
        <ArtistHeader item={item} action={action} portrait={portrait} />
      )}
      {qid && (
        <div
          aria-live="polite"
          aria-atomic="true"
          className={description ? undefined : "sr-only"}
        >
          {description && (
            <p className="my-3 border-l-2 border-primary pl-3 leading-relaxed">
              {description}{" "}
              <a
                href={"https://www.wikidata.org/wiki/" + qid}
                referrerPolicy="no-referrer"
                className="inline-flex min-h-6 items-center text-sm font-bold text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Wikidata · CC0
              </a>
            </p>
          )}
        </div>
      )}
    </>
  );
}
