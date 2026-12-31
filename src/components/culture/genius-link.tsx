"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { geniusEnrichment, geniusArtistLink } from "@/modules/genius-contract";

export function GeniusLink({
  id,
  enabled,
  fallback,
}: {
  id: string;
  enabled: boolean;
  fallback?: string;
}) {
  const [result, setResult] = useState<{ id: string; link: string }>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          "/api/v1/music/genius-artist?" + new URLSearchParams({ id }),
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!response.ok) return;
        const body = await response.json();
        const data = geniusEnrichment.safeParse(body?.data).data;
        if (data?.status === "ready" && !controller.signal.aborted)
          setResult({ id, link: data.link });
      } catch {
        /* Optional enrichment never blocks primary metadata. */
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, enabled]);
  const official = enabled && result?.id === id ? result.link : null;
  const link = official ?? geniusArtistLink(fallback);
  if (!link) return null;
  return (
    <a
      className="mt-2 inline-flex min-h-11 items-center gap-1 font-bold underline underline-offset-4"
      href={link}
      referrerPolicy="no-referrer"
    >
      Read about the artist on Genius{" "}
      {!official && (
        <span className="text-xs text-muted-foreground">(via Wikidata)</span>
      )}{" "}
      <ArrowUpRight size={16} aria-hidden />
    </a>
  );
}
