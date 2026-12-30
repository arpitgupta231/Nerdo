"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FollowAction, PersonRow } from "@/components/culture/people-results";
import { quietInk } from "@/components/ui/editorial-styles";
import type {
  ConnectionView,
  MemberConnections,
  MemberProfile,
} from "@/modules/people-contract";

export function ConnectionCounts({
  profile,
  path,
  view,
}: {
  profile: MemberProfile | null;
  path: string;
  view?: ConnectionView;
}) {
  const items: [ConnectionView, number][] = [
    ["followers", profile?.followerCount ?? 0],
    ["following", profile?.followingCount ?? 0],
  ];
  return (
    <nav
      aria-label="Profile connections"
      className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"
    >
      {items.map(([name, count]) => (
        <Link
          key={name}
          href={path + "?view=" + name}
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:underline aria-[current]:text-foreground"
          aria-current={view === name ? "page" : undefined}
        >
          <strong className="text-base text-foreground tabular-nums">
            {count}
          </strong>
          {name === "followers" && count === 1 ? "follower" : name}
        </Link>
      ))}
      {profile?.mutual && (
        <span className="font-semibold text-muted-foreground">Mutual</span>
      )}
    </nav>
  );
}

export function MemberFollow({ profile }: { profile: MemberProfile }) {
  const router = useRouter();
  return <FollowAction person={profile} refresh={() => router.refresh()} />;
}

export function ConnectionList({
  data,
  view,
  path,
  viewerId,
  after,
}: {
  data: MemberConnections;
  view: ConnectionView;
  path: string;
  viewerId: string;
  after?: string;
}) {
  const router = useRouter();
  return (
    <section
      aria-label={view === "followers" ? "Followers" : "Following"}
      className="py-6"
    >
      <h2 className="mb-4 text-2xl capitalize">{view}</h2>
      {data.people.length ? (
        <ul className="divide-y divide-foreground/15 border-y border-foreground/15">
          {data.people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              self={person.id === viewerId}
              refresh={() => router.refresh()}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          No {view === "followers" ? "followers" : "followed members"} to show.
        </p>
      )}
      <nav aria-label="Connections pages" className="mt-4 flex flex-wrap gap-3">
        {after && (
          <Link className={quietInk} href={path + "?view=" + view}>
            First page
          </Link>
        )}
        {data.next && (
          <Link
            className={quietInk}
            href={
              path + "?view=" + view + "&after=" + encodeURIComponent(data.next)
            }
          >
            Next page
          </Link>
        )}
      </nav>
    </section>
  );
}
