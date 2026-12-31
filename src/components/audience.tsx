"use client";
import { ChevronDown, LockKeyhole, UsersRound } from "lucide-react";
import type { Audience as Visibility } from "@/modules/feed-contract";
import { audienceLabels } from "@/lib/feed-participation";

export function Audience({
  value,
  change,
  disabled = false,
  review = false,
}: {
  value: Visibility;
  change: (v: Visibility) => void;
  disabled?: boolean;
  review?: boolean;
}) {
  return (
    <label className="relative inline-flex min-h-11 items-center gap-2 rounded-lg border border-foreground/25 bg-surface px-3 text-sm font-bold focus-within:outline-2 focus-within:outline-focus">
      {value === "private" ? (
        <LockKeyhole size={15} aria-hidden />
      ) : (
        <UsersRound size={16} aria-hidden />
      )}
      <select
        aria-label={review ? "Review audience" : "Post audience"}
        name={review ? "reviewAudience" : "audience"}
        value={value}
        disabled={disabled}
        className="min-h-11 cursor-pointer appearance-none bg-transparent pr-6 font-bold"
        onChange={(e) => change(e.target.value as Visibility)}
      >
        {Object.entries(audienceLabels).map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        size={15}
        className="pointer-events-none absolute right-3"
      />
    </label>
  );
}
