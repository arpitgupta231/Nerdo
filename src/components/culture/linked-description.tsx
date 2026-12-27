"use client";

import { useEffect, useState } from "react";
import type { MusicKind } from "@/modules/music-contract";
import { readDescription } from "@/providers/wikidata";

export function LinkedDescription({
  kind,
  id,
  qid,
}: {
  kind: MusicKind;
  id: string;
  qid: string;
}) {
  const [description, setDescription] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    // Skip transient mounts when navigating between results.
    const start = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const text = await readDescription(kind, id, qid, controller.signal);
        if (!controller.signal.aborted) setDescription(text);
      } catch {
        // Missing enrichment leaves the MusicBrainz page intact.
      } finally {
        clearTimeout(timeout);
      }
    }, 150);
    return () => {
      clearTimeout(start);
      controller.abort();
    };
  }, [kind, id, qid]);

  return (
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
  );
}
