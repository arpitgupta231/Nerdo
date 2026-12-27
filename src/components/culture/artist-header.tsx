import Image from "next/image";
import { Mic2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { MusicItem } from "@/modules/music-contract";
import type { Portrait } from "@/providers/commons";

export function ArtistHeader({
  item,
  action,
  portrait,
}: {
  item: MusicItem;
  action?: ReactNode;
  portrait: (Portrait & { src: string }) | null;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <header className="@container border-t-2 pt-4">
      <div className="flex flex-col items-start gap-4 @min-[17rem]:flex-row @min-[17rem]:items-center sm:gap-7">
        <div className="relative grid size-24 shrink-0 place-items-center sm:size-36">
          {!loaded && (
            <div className="grid size-full place-items-center rounded-full border-2 bg-primary shadow-[4px_4px_0_var(--foreground)]">
              <Mic2 aria-hidden className="size-1/2" />
            </div>
          )}
          {portrait && (
            <Image
              unoptimized
              src={portrait.src}
              alt={loaded ? item.name : ""}
              fill
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(false)}
              className={loaded ? "object-contain" : "invisible"}
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.16em] uppercase">
            <span aria-hidden className="h-1 w-6 bg-primary" /> Artist
          </p>
          <h1 className="mt-2 text-4xl sm:text-6xl">{item.name}</h1>
          {item.disambiguation && (
            <p className="mt-2 text-muted-foreground">{item.disambiguation}</p>
          )}
          {action}
        </div>
      </div>
      {loaded && portrait && (
        <p className="mt-3 text-xs font-medium text-muted-foreground">
          Photo by {portrait.creator} ·{" "}
          <a
            className="inline-flex min-h-6 items-center font-bold underline underline-offset-4"
            referrerPolicy="no-referrer"
            href={portrait.source}
          >
            Wikimedia Commons
          </a>
          {" · "}
          <a
            className="inline-flex min-h-6 items-center font-bold underline underline-offset-4"
            referrerPolicy="no-referrer"
            href={portrait.licenseUrl}
          >
            {portrait.license}
          </a>
        </p>
      )}
    </header>
  );
}
