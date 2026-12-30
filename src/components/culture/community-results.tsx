"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { topics } from "@/components/community-topics";
import {
  communities,
  type Community,
  type Discovery,
} from "@/modules/discovery-contract";
import { accent } from "@/components/ui/editorial-styles";
import { cn } from "@/lib/utils";
import { Remote } from "./remote";

const descriptions: Record<Community, string> = {
  movie: "Discuss films, cinema and movie reviews.",
  tv: "Talk about television, TV series and shows.",
  album: "Share records, albums, music releases and reviews.",
  artist: "Discuss musicians, bands and artists.",
};

export function matchingCommunities(value: string) {
  const terms = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return communities.filter((community) => {
    const text = (
      topics[community].name +
      " " +
      descriptions[community]
    ).toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

export function CommunityRows({
  q,
  data,
}: {
  q: string;
  data: Pick<Discovery, "participating" | "communities">;
}) {
  const results = matchingCommunities(q);
  if (!data.participating)
    return (
      <div className="max-w-lg space-y-5 py-4">
        <h2 className="text-2xl">Join the member feed first</h2>
        <p>
          Once you participate, you can join communities and explore topic
          feeds.
        </p>
        <Link href="/feed" className={accent}>
          Go to Feed
        </Link>
      </div>
    );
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
        {results.map((community) => {
          const { name, Icon, tint } = topics[community];
          const joined = data.communities.includes(community);
          return (
            <li key={community}>
              <Link
                prefetch={false}
                href={
                  joined
                    ? "/feed?community=" + community
                    : "/feed/communities#community-" + community
                }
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
                    {descriptions[community]}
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
    <Remote<Discovery>
      path="discovery"
      guestMessage="Log in and join the member feed to explore communities."
      loading={
        <div role="status" className="divide-y divide-foreground/20">
          <span className="sr-only">Loading communities…</span>
          {communities.map((community) => (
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
