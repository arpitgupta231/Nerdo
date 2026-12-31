"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Community } from "@/modules/discovery-contract";
import { communityPresentation } from "./community-topics";
import {
  communityHref,
  type CommunityRecord,
} from "@/modules/community-contract";

type FeedSection = "all" | "following" | "communities";

export function FeedSections({
  active,
  allHref = "/feed",
  followingHref = "/feed?following=yes",
  joinedCommunities = [],
  activeCommunity,
  communityDirectory = [],
}: {
  active?: FeedSection;
  allHref?: string;
  followingHref?: string;
  joinedCommunities?: readonly Community[];
  activeCommunity?: Community;
  communityDirectory?: readonly CommunityRecord[];
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  useEffect(() => {
    function dismiss(event: Event) {
      if (event.target instanceof Node && !menu.current?.contains(event.target))
        close();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  const buttonClass =
    "inline-flex min-h-12 items-center justify-center border-b-[3px] border-transparent pt-[3px] text-sm font-extrabold text-muted-foreground transition-colors hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground sm:text-base";

  return (
    <nav
      aria-label="Feed sections"
      className="relative flex w-fit min-w-0 max-w-full flex-wrap items-center gap-x-4 sm:gap-x-6"
    >
      {(
        [
          ["all", "All", allHref],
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
      <details
        ref={menu}
        className="group min-w-0"
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            close();
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary
          aria-label={
            activeCommunity
              ? communityPresentation(activeCommunity, communityDirectory)
                  .name + ", Communities"
              : "Communities"
          }
          aria-current={active === "communities" ? "true" : undefined}
          className={
            buttonClass +
            " max-w-full cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden"
          }
        >
          <span className="max-w-48 truncate">
            {activeCommunity
              ? communityPresentation(activeCommunity, communityDirectory).name
              : "Communities"}
          </span>
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="absolute top-full left-0 z-30 mt-1.5 max-h-[50dvh] w-64 max-w-[80vw] overflow-y-auto overscroll-contain rounded-xl border border-foreground/20 bg-surface p-2 shadow-lg">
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
