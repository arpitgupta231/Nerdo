"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import type { Community } from "@/modules/discovery-contract";
import { communityPresentation } from "./community-topics";
import {
  communityHref,
  type CommunityRecord,
} from "@/modules/community-contract";

type FeedSection = "all" | "following" | "communities";

export function FeedSections({
  active,
  followingHref = "/feed?following=yes",
  joinedCommunities = [],
  activeCommunity,
  communityDirectory = [],
}: {
  active?: FeedSection;
  followingHref?: string;
  joinedCommunities?: readonly Community[];
  activeCommunity?: Community;
  communityDirectory?: readonly CommunityRecord[];
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  const buttonClass =
    "inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-[current]:bg-foreground aria-[current]:text-background sm:px-4";

  return (
    <nav
      aria-label="Feed sections"
      className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2"
    >
      {(
        [
          ["all", "All", "/feed"],
          ["following", "Following", followingHref],
        ] as const
      ).map(([section, label, href]) => (
        <Link
          key={section}
          aria-current={active === section ? "page" : undefined}
          className={buttonClass}
          href={href}
        >
          {label}
        </Link>
      ))}
      <details ref={menu} className="group relative">
        <summary
          aria-label="Communities"
          className={
            buttonClass +
            " cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden " +
            (active === "communities" ? "bg-primary/15 text-foreground" : "")
          }
        >
          <span>
            {activeCommunity
              ? communityPresentation(activeCommunity, communityDirectory).name
              : "Communities"}
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className="transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="absolute top-full right-0 z-30 mt-1.5 w-52 max-w-[70vw] rounded-xl border border-foreground/20 bg-surface p-2 shadow-lg">
          <p className="px-2 py-1 text-xs font-bold text-muted-foreground">
            Your communities
          </p>
          {joinedCommunities.length ? (
            <ul className="space-y-1">
              {joinedCommunities.map((key) => {
                const { Icon, name, tint } = communityPresentation(
                  key,
                  communityDirectory,
                );
                return (
                  <li key={key}>
                    <Link
                      href={communityHref(key)}
                      prefetch={false}
                      aria-current={
                        activeCommunity === key ? "page" : undefined
                      }
                      onClick={close}
                      className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold hover:bg-foreground/5 aria-[current]:bg-primary/15"
                    >
                      <span
                        className={
                          "grid size-7 shrink-0 place-items-center rounded-full " +
                          tint
                        }
                      >
                        <Icon size={16} aria-hidden />
                      </span>
                      {name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-2 py-2 text-sm text-muted-foreground">
              No joined communities yet.
            </p>
          )}
          <Link
            href="/feed/communities"
            prefetch={false}
            aria-current={
              active === "communities" && !activeCommunity ? "page" : undefined
            }
            onClick={close}
            className="mt-1 flex min-h-11 items-center gap-2 rounded-lg border-t border-foreground/15 px-2 text-sm font-bold hover:bg-foreground/5"
          >
            <Plus size={17} aria-hidden />
            Browse communities
          </Link>
        </div>
      </details>
    </nav>
  );
}
