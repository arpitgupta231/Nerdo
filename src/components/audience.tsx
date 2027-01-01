"use client";
import { ChevronDown } from "lucide-react";
import { communityPresentation } from "./community-topics";
import type { CommunityRecord } from "@/modules/community-contract";
import type { ReviewRoute } from "@/modules/feed-contract";

export type PostDestination = ReviewRoute | "";
export function canPostTo(value: PostDestination, joined: readonly string[]) {
  return (
    value === "members" ||
    value === "followers" ||
    value === "mutuals" ||
    (value.startsWith("community:") && joined.includes(value.slice(10)))
  );
}
export function PostDestinationPicker({
  value,
  review = false,
  joined,
  change,
  disabled = false,
  communityDirectory = [],
}: {
  review?: boolean;
  value: PostDestination;
  joined: readonly string[];
  change: (next: PostDestination) => void;
  disabled?: boolean;
  communityDirectory?: readonly CommunityRecord[];
}) {
  return (
    <label className="relative flex min-w-0 w-fit max-w-full min-h-11 items-center gap-2 rounded-lg border border-foreground/25 bg-surface px-3 text-sm">
      <span className="shrink-0 font-semibold text-muted-foreground">
        Post to
      </span>
      <select
        aria-label="Post destination"
        name={review ? "reviewAudience" : "destination"}
        value={value}
        disabled={disabled}
        className="min-h-11 min-w-0 cursor-pointer appearance-none bg-transparent pr-6 font-bold"
        onChange={(e) => change(e.target.value as PostDestination)}
      >
        {!value && (
          <option value="" disabled>
            Choose…
          </option>
        )}
        {value === "private" && (
          <option value="private" disabled>
            Choose to share
          </option>
        )}
        {value === "mutuals" && <option value="mutuals">Keep Mutuals</option>}
        <option value="members">Feed</option>
        <option value="followers">Followers</option>
        {joined.map((key) => (
          <option key={key} value={"community:" + key}>
            {communityPresentation(key, communityDirectory).name}
          </option>
        ))}
        {value.startsWith("community:") &&
          !joined.includes(value.slice(10)) && (
            <option value={value} disabled>
              {communityPresentation(value.slice(10), communityDirectory).name}{" "}
              (not joined)
            </option>
          )}
      </select>
      <ChevronDown
        aria-hidden
        size={15}
        className="pointer-events-none absolute right-3"
      />
    </label>
  );
}
