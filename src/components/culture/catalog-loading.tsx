"use client";

import { useLinkStatus } from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Keep route validation ahead of streaming so unknown IDs still return 404.
export function OpeningDetails() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      role="status"
      className="absolute inset-x-0 bottom-0 h-1 rounded-full bg-primary"
    >
      <span className="sr-only">Opening details…</span>
    </span>
  ) : null;
}

function Block({ className }: { className: string }) {
  return <div className={cn("rounded-md bg-foreground/10", className)} />;
}

function Loading({ label, children }: { label: string; children: ReactNode }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      role="status"
      className="relative text-sm font-semibold text-muted-foreground"
    >
      <span className={slow ? "absolute inset-x-0 top-6" : "sr-only"}>
        {slow ? "Still loading " : "Loading "}
        {label}…
      </span>
      <div
        aria-hidden="true"
        className={
          slow ? "invisible" : "text-foreground motion-safe:animate-pulse"
        }
      >
        {children}
      </div>
    </div>
  );
}

const widths = ["w-2/3", "w-1/2", "w-3/4", "w-2/5"];

export function MusicRowsLoading({ artist }: { artist: boolean }) {
  return (
    <Loading label={artist ? "artists" : "albums"}>
      <div className="divide-y divide-foreground/20">
        {widths.map((width) => (
          <div key={width} className="flex items-center gap-4 py-4">
            <Block className="size-9 rounded-full bg-primary/35" />
            <div className="flex h-[3.25rem] max-w-xl flex-1 flex-col justify-center gap-2">
              <Block className={cn("h-5", width)} />
              <Block className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function ArtistLoading() {
  return (
    <Loading label="artist details and discography">
      <div className="@container border-t-2 border-foreground/20 pt-4">
        <div className="flex flex-col items-start gap-4 @min-[17rem]:flex-row @min-[17rem]:items-center sm:gap-7">
          <Block className="size-24 shrink-0 rounded-full bg-primary/35 sm:size-36" />
          <div className="min-w-0 flex-1 space-y-3 py-2 sm:py-2.5">
            <Block className="h-3 w-16" />
            <Block className="h-9 w-3/4 max-w-sm sm:h-14" />
            <Block className="h-4 w-2/5" />
            <Block className="h-4 w-24 max-w-full" />
          </div>
        </div>
      </div>
      <div className="mt-4 grid gap-x-5 gap-y-3 rounded-2xl border-2 border-foreground/20 bg-white/60 p-4 sm:grid-cols-2 sm:p-5">
        {widths.map((width) => (
          <div key={width} className="space-y-2 py-1">
            <Block className="h-3 w-20" />
            <Block className={cn("h-5", width)} />
          </div>
        ))}
      </div>
      <div className="mt-12 space-y-4 border-t-2 border-foreground/20 pt-5">
        <Block className="h-7 w-2/3 max-w-xs" />
        <Block className="h-4 w-4/5 max-w-md" />
        {widths.slice(0, 3).map((width) => (
          <div
            key={width}
            className="flex items-center gap-4 border-b border-foreground/15 py-3"
          >
            <Block className="h-3 w-10" />
            <Block className={cn("h-4 max-w-sm", width)} />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export const coverWidth = "w-24 shrink-0 min-[375px]:w-28 sm:w-36";

export function AlbumLoading() {
  return (
    <Loading label="album details">
      <div className="flex gap-3 sm:gap-5">
        <div className={coverWidth}>
          <Block className="aspect-square rounded-xl border-2 border-foreground/15 bg-primary/20" />
          <Block className="mt-2 h-3 w-full" />
          <Block className="mt-1 h-3 w-2/3" />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <Block className="h-6 w-4/5 max-w-sm sm:h-9" />
          <Block className="h-4 w-1/2" />
          <Block className="h-3 w-2/3" />
          <Block className="h-4 w-24 max-w-full" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <Block className="h-5 w-48 max-w-full" />
        <Block className="h-4 w-2/3 max-w-md" />
        <Block className="h-3 w-1/2 max-w-xs" />
      </div>
      <div className="mt-4 divide-y divide-foreground/15 rounded-2xl border-2 border-foreground/20 bg-white/60 p-3 sm:p-4">
        <Block className="mb-3 h-6 w-32" />
        {widths.map((width) => (
          <div
            key={width}
            className="grid grid-cols-[2rem_1fr_auto] gap-2 py-3"
          >
            <Block className="size-3" />
            <Block className={cn("h-3", width)} />
            <Block className="h-3 w-9" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export const titleGrid =
  "grid grid-cols-1 items-start gap-8 @min-[43rem]:grid-cols-[minmax(0,1fr)_20rem] @min-[56rem]:grid-cols-[minmax(0,1fr)_23rem]";
export const posterGrid =
  "grid grid-cols-1 items-start gap-5 @min-[17rem]:grid-cols-[28%_1fr]";
export const backdropSize =
  "relative aspect-[2/1] overflow-hidden rounded-3xl border-2 sm:aspect-[3/1]";

export function TitleLoading() {
  return (
    <Loading label="title details">
      <Block
        className={cn(backdropSize, "border-foreground/15 bg-primary/15")}
      />
      <div className={cn(titleGrid, "mt-6")}>
        <div>
          <div className={posterGrid}>
            <Block className="relative -mt-16 ml-3 aspect-[2/3] w-[28%] rounded-xl border-2 border-foreground/20 bg-background sm:-mt-24 @min-[17rem]:w-auto" />
            <div className="space-y-4 py-1">
              <Block className="h-4 w-2/3" />
              <Block className="h-9 w-5/6 sm:h-14" />
              <Block className="h-4 w-3/4" />
              <Block className="h-4 w-1/2" />
              <Block className="h-4 w-24 max-w-full" />
            </div>
          </div>
          <div className="mt-8 space-y-3">
            <Block className="h-4 w-full" />
            <Block className="h-4 w-11/12" />
            <Block className="h-4 w-2/3" />
          </div>
        </div>
        <div className="border-y-2 border-foreground/20 py-5">
          <Block className="h-6 w-1/2" />
          <Block className="mt-6 h-6 w-3/4" />
        </div>
      </div>
    </Loading>
  );
}
