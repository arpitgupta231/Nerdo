"use client";

import Image from "next/image";
import { Clapperboard, Disc3 } from "lucide-react";
import { useState } from "react";

export function ProfileFavouriteCover({
  cover,
  album,
}: {
  cover: string | null;
  album: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = album ? Disc3 : Clapperboard;
  return (
    <span
      className={
        "relative grid w-full place-items-center overflow-hidden rounded-lg border border-foreground/20 bg-foreground/5 " +
        (album ? "aspect-square" : "aspect-[2/3]")
      }
    >
      {cover && !failed ? (
        <Image
          src={cover}
          alt=""
          fill
          loading="lazy"
          unoptimized
          referrerPolicy="no-referrer"
          className="object-cover transition-opacity group-hover:opacity-90"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex flex-col items-center gap-1 p-1 text-center text-xs text-muted-foreground">
          <Icon className="size-7 sm:size-10" aria-hidden />
          <span>Cover unavailable</span>
        </span>
      )}
    </span>
  );
}
