"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useViewerScope } from "@/components/navigation";
import { Monogram } from "@/components/ui/editorial";
import { accent, quietInk } from "@/components/ui/editorial-styles";
import {
  normalizePeopleQuery,
  memberProfilePath,
  type PeopleSearch,
  type Person,
} from "@/modules/people-contract";
import { Remote } from "./remote";

export function FollowAction({
  person,
  refresh,
}: {
  person: Person;
  refresh: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function changeFollow() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/v1/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: person.following ? "unfollow" : "follow",
          id: person.id,
        }),
      });
      if (!response.ok) {
        const result = await response.json();
        setError(result.error?.message ?? "Couldn't save. Try again.");
        return;
      }
      refresh();
    } catch {
      setError("Couldn't confirm the change. Refresh before trying again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="shrink-0">
      <button
        type="button"
        className={quietInk + " shrink-0 px-2"}
        disabled={pending}
        aria-label={
          (person.following ? "Unfollow @" : "Follow @") + person.handle
        }
        onClick={() => void changeFollow()}
      >
        {pending ? "Saving…" : person.following ? "Unfollow" : "Follow"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function PersonRow({
  person,
  refresh,
  self = false,
}: {
  person: Person;
  refresh: () => void;
  self?: boolean;
}) {
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <Link
          prefetch={false}
          href={self ? "/profile" : memberProfilePath(person.handle)}
          className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg hover:bg-foreground/5 focus-visible:outline-2"
        >
          <Monogram handle={person.handle} />
          <span className="min-w-0 flex-1 wrap-anywhere">
            <strong className="block font-display text-lg underline-offset-4 group-hover:underline">
              @{person.handle}
            </strong>
            {person.mutual && (
              <span className="block text-xs font-semibold text-muted-foreground">
                Mutual
              </span>
            )}
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0" />
        </Link>
        {!self && <FollowAction person={person} refresh={refresh} />}
      </div>
    </li>
  );
}

export function PeopleRows({
  data,
  refresh,
}: {
  data: PeopleSearch;
  refresh: () => void;
}) {
  if (!data.participating)
    return (
      <div className="max-w-lg space-y-4 py-4">
        <h2 className="text-2xl">Find people in Feed</h2>
        <p>
          The member directory is available to participating members. Head to
          Feed to start taking part.
        </p>
        <Link href="/feed" className={accent}>
          Go to Feed
        </Link>
      </div>
    );
  if (!data.people.length)
    return (
      <p role="status" className="py-4 text-muted-foreground">
        No people found. Try a different handle.
      </p>
    );
  return (
    <div>
      <p role="status" className="mb-2 text-sm text-muted-foreground">
        {data.people.length} {data.people.length === 1 ? "person" : "people"}
      </p>
      <ul className="max-w-2xl divide-y divide-foreground/20 border-y border-foreground/20">
        {data.people.map((person) => (
          <PersonRow key={person.id} person={person} refresh={refresh} />
        ))}
      </ul>
    </div>
  );
}

export function PeopleResults({ q }: { q: string }) {
  const viewerScope = useViewerScope();
  const query = normalizePeopleQuery(q);
  if (!query)
    return (
      <div className="max-w-lg space-y-3 py-4">
        <h2 className="text-2xl">Find people by handle</h2>
        <p
          role={q.trim() ? "status" : undefined}
          className="text-muted-foreground"
        >
          Use letters, numbers or underscores to search a handle.
        </p>
      </div>
    );
  return (
    <Remote<PeopleSearch>
      key={viewerScope}
      path={"people?" + new URLSearchParams({ q: query })}
      guestMessage="Log in or finish your profile to find Nerdo members."
      loading={
        <div role="status" className="max-w-2xl divide-y divide-foreground/20">
          <span className="sr-only">Loading people…</span>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              aria-hidden
              className="flex items-center gap-3 py-5 sm:py-4 motion-safe:animate-pulse"
            >
              <div className="size-10 shrink-0 rounded-full bg-foreground/10" />
              <div className="h-5 w-2/5 rounded bg-foreground/10" />
            </div>
          ))}
        </div>
      }
    >
      {(data, refresh) => <PeopleRows data={data} refresh={refresh} />}
    </Remote>
  );
}
