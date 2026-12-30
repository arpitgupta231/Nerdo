import {
  musicRow,
  portraitSize,
  detailLabel,
  detailTitle,
} from "./catalog-loading";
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
    <header className="@container border-t-2 pt-6 sm:pt-4">
      <div className={musicRow + " @min-[17rem]:items-center"}>
        <div className={portraitSize + " relative grid place-items-center"}>
          {!loaded && (
            <div className="grid size-full place-items-center rounded-full bg-primary text-primary-foreground">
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
          <p className={detailLabel}>Artist</p>
          <h1 className={detailTitle}>{item.name}</h1>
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
