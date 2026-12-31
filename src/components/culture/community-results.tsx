"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { communityPresentation } from "@/components/community-topics";
import {
  communityHref,
  type CommunityDirectory,
} from "@/modules/community-contract";
import { cn } from "@/lib/utils";
import { Remote } from "./remote";

export function CommunityRows({
  q,
  data,
}: {
  q: string;
  data: CommunityDirectory;
}) {
  const results = data.items;
  if (!results.length)
    return (
      <p role="status" className="py-4 text-muted-foreground">
        No communities found. Try another search.
      </p>
    );
  return (
    <div>
      {!q && <h2 className="mb-3 text-2xl">Explore communities</h2>}
      <p role="status" className="mb-2 text-sm text-muted-foreground">
        {results.length} {results.length === 1 ? "community" : "communities"}
      </p>
      <ul className="divide-y divide-foreground/20 border-y border-foreground/20">
        {results.map((record) => {
          const community = record.slug;
          const { name, Icon, tint } = communityPresentation(
            community,
            data.items,
          );
          const joined = data.participating && data.joined.includes(community);
          return (
            <li key={community}>
              <Link
                prefetch={false}
                href={communityHref(community)}
                className="group flex min-h-11 items-center gap-3 rounded-lg py-5 sm:py-4 hover:bg-foreground/5 focus-visible:outline-2"
              >
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full",
                    tint,
                  )}
                >
                  <Icon size={22} aria-hidden />
                </span>
                <span className="min-w-0 grow wrap-anywhere">
                  <strong className="block font-display text-lg underline-offset-4 group-hover:underline">
                    {name}
                  </strong>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {record.description}
                  </span>
                  <span className="mt-1 block text-xs font-semibold">
                    {joined ? "Joined · Open topic feed" : "View community"}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CommunityResults({ q }: { q: string }) {
  return (
    <Remote<CommunityDirectory>
      path={"communities" + (q ? "?" + new URLSearchParams({ q }) : "")}
      guestMessage="Log in to explore community topics and see your joined communities."
      loading={
        <div role="status" className="divide-y divide-foreground/20">
          <span className="sr-only">Loading communities…</span>
          {[0, 1, 2, 3].map((community) => (
            <div
              key={community}
              aria-hidden
              className="flex items-center gap-3 py-5 sm:py-4 motion-safe:animate-pulse"
            >
              <div className="size-11 shrink-0 rounded-full bg-foreground/10" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-2/5 rounded bg-foreground/10" />
                <div className="h-3 w-4/5 rounded bg-foreground/10" />
              </div>
            </div>
          ))}
        </div>
      }
    >
      {(data) => <CommunityRows q={q} data={data} />}
    </Remote>
  );
}
