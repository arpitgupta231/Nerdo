"use client";

import { useEffect, useState } from "react";
import { catalogSource, type CatalogSource } from "@/modules/catalog-identity";
import { lookupWikidata } from "@/providers/catalog-wikidata";

export function CatalogDescription({
  source,
  overview,
}: {
  source?: CatalogSource;
  overview?: string;
}) {
  const text = overview?.trim();
  if (text)
    return <p className="max-w-prose text-lg leading-relaxed">{text}</p>;

  const fallback = overview === undefined ? null : "No synopsis available.";
  const ref = catalogSource.safeParse(source).data;
  if (!ref) return fallback && <p>{fallback}</p>;
  return (
    <OptionalDescription
      key={[ref.provider, ref.kind, ref.id].join(":")}
      source={ref}
      fallback={fallback}
    />
  );
}

function OptionalDescription({
  source: { kind, id },
  fallback,
}: {
  source: CatalogSource;
  fallback: string | null;
}) {
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof lookupWikidata>>>(null);
  useEffect(() => {
    const controller = new AbortController();
    // Ignore transient mounts. The heading, credits and tracks are already usable.
    const start = setTimeout(async () => {
      const match = await lookupWikidata(kind, id, controller.signal);
      if (match && !controller.signal.aborted) setResult(match);
    }, 150);
    return () => {
      clearTimeout(start);
      controller.abort();
    };
  }, [kind, id]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={result || fallback ? undefined : "sr-only"}
    >
      {result ? (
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
    </div>
  );
}
