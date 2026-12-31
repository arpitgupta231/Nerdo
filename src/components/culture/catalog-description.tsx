"use client";

import { useEffect, useState } from "react";
import { catalogSource, type CatalogSource } from "@/modules/catalog-identity";
import {
  lookupWikidata,
  type CatalogMetadata,
} from "@/providers/catalog-wikidata";

export function CatalogDescription({
  source,
  overview,
}: {
  source?: CatalogSource;
  overview?: string;
}) {
  const text = overview?.trim();
  const result = useCatalogMetadata(text ? undefined : source);
  if (text)
    return <p className="max-w-prose text-lg leading-relaxed">{text}</p>;
  return (
    <WikidataDescription result={result} fallback="No synopsis available." />
  );
}

export function useCatalogMetadata(source?: CatalogSource) {
  const ref = catalogSource.safeParse(source).data;
  const kind = ref?.kind;
  const id = ref?.id;
  const [result, setResult] = useState<{
    kind: CatalogSource["kind"];
    id: string;
    match: CatalogMetadata;
  }>();
  useEffect(() => {
    if (!kind || !id) return;
    const controller = new AbortController();
    // Ignore transient mounts. The heading, credits and tracks are already usable.
    const start = setTimeout(async () => {
      const match = await lookupWikidata(kind, id, controller.signal);
      if (match && !controller.signal.aborted) setResult({ kind, id, match });
    }, 150);
    return () => {
      clearTimeout(start);
      controller.abort();
    };
  }, [kind, id]);
  return result && result.kind === kind && result.id === id
    ? result.match
    : null;
}

export function WikidataDescription({
  result,
  fallback = null,
}: {
  result: CatalogMetadata | null;
  fallback?: string | null;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={
        result?.description || result?.wikipedia || fallback
          ? undefined
          : "sr-only"
      }
    >
      {result?.description ? (
        <p className="mt-3 max-w-prose border-l-2 border-primary pl-3 leading-relaxed wrap-anywhere">
          {result.description}{" "}
          <a
            href={"https://www.wikidata.org/wiki/" + result.itemId}
            referrerPolicy="no-referrer"
            className="inline-flex min-h-8 items-center text-sm font-bold text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Wikidata · CC0
          </a>
        </p>
      ) : (
        fallback
      )}
      {!result?.description && result?.wikipedia && (
        <a
          className="block min-h-8 font-semibold underline text-sm"
          href={result.wikipedia}
          referrerPolicy="no-referrer"
        >
          Read about this title on Wikipedia
        </a>
      )}
    </div>
  );
}
