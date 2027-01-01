import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Heart, LockKeyhole, MessageCircle } from "lucide-react";
import { FavouriteShelves } from "@/components/profile-favourites";
import { memberOverviewFor } from "@/modules/profile-overview";
import {
  ConnectionCounts,
  ConnectionList,
  MemberFollow,
} from "@/components/profile-connections";
import { Monogram, Rule } from "@/components/ui/editorial";
import { quietInk } from "@/components/ui/editorial-styles";
import { via } from "@/lib/return-route";
import { formatSocialTime } from "@/lib/social-time";
import { getViewer } from "@/modules/viewer";
import { memberConnectionsFor, memberProfileFor } from "@/modules/people";
import { memberHandle, memberProfilePath } from "@/modules/people-contract";
import { readFeed } from "@/modules/feed";
import { TasteBadge } from "@/components/shared-taste";
import { sharedTasteFor } from "@/modules/taste-sharing-repository";

export const metadata = { title: "Member profile" };

export default async function MemberProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { username } = await params;
  const { view, after, ...extra } = await searchParams;
  if (
    !memberHandle(username) ||
    Object.keys(extra).length ||
    (view !== undefined &&
      view !== "posts" &&
      view !== "followers" &&
      view !== "following") ||
    (after !== undefined &&
      ((view !== "followers" && view !== "following") || !memberHandle(after)))
  )
    notFound();
  const path = memberProfilePath(username);
  const suffix = view
    ? "?view=" + view + (after ? "&after=" + encodeURIComponent(after) : "")
    : "";
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", path + suffix));
  if (!viewer.profile) redirect(via("/onboarding", path + suffix));
  if (viewer.profile.username === username) redirect("/profile" + suffix);
  const profile = await memberProfileFor(viewer.id, username);
  // Indistinguishable missing, blocked, and non-participating accounts.
  if (!profile) notFound();
  const connectionView =
    view === "followers" || view === "following" ? view : undefined;
  const [connections, timeline, overview, taste] = await Promise.all([
    connectionView
      ? memberConnectionsFor(viewer.id, profile.id, connectionView, after)
      : null,
    !connectionView ? readFeed(viewer.id, { member: profile.id }) : null,
    !view
      ? memberOverviewFor(viewer.id, profile.id).catch(() => undefined)
      : null,
    sharedTasteFor(viewer.id, profile.id).catch(() => null),
  ]);
  const visiblePosts =
    timeline?.posts.slice(0, view === "posts" ? undefined : 3) ?? [];

  return (
    <section className="mx-auto -mt-4 mb-auto w-full max-w-3xl wrap-anywhere sm:-mt-6">
      <header className="pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <Monogram
              handle={profile.handle}
              className="size-14 border border-foreground/15 text-2xl sm:size-24 sm:text-5xl"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
                Member profile
              </p>
              <h1 className="mt-1 text-[clamp(1.75rem,6vw,3rem)] leading-tight">
                @{profile.handle}
              </h1>
              {taste && <TasteBadge portrait={taste} handle={profile.handle} />}
            </div>
          </div>
          <MemberFollow profile={profile} />
        </div>
        <ConnectionCounts profile={profile} path={path} view={connectionView} />
      </header>
      <Rule />
      <nav
        aria-label="Profile sections"
        className="flex flex-wrap gap-x-5 border-b border-foreground/20 text-sm font-bold sm:gap-x-7 sm:text-base"
      >
        {[
          ["Overview", path],
          ["Posts", path + "?view=posts"],
        ].map(([label, href], index) => (
          <Link
            key={href}
            href={href}
            aria-current={
              !connectionView && Number(view === "posts") === index
                ? "page"
                : undefined
            }
            className="inline-flex min-h-11 items-center border-b-[3px] border-transparent text-muted-foreground aria-[current]:border-primary aria-[current]:text-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      {connectionView && connections ? (
        <ConnectionList
          data={connections}
          view={connectionView}
          path={path}
          viewerId={viewer.id}
          after={after}
        />
      ) : (
        <>
          {!view &&
            (overview ? (
              <>
                <section aria-label="About member" className="space-y-2 pt-6">
                  <h2 className="text-2xl">{overview.displayName}</h2>
                  {overview.bio && (
                    <p className="max-w-prose whitespace-pre-wrap leading-relaxed">
                      {overview.bio}
                    </p>
                  )}
                </section>
                <FavouriteShelves
                  films={overview.films}
                  albums={overview.albums}
                  readOnly
                />
              </>
            ) : (
              <p className="flex items-center gap-2 border-b border-foreground/20 py-5 text-sm text-muted-foreground">
                {overview === null && (
                  <LockKeyhole aria-hidden size={16} className="shrink-0" />
                )}
                {overview === undefined
                  ? "Overview is temporarily unavailable."
                  : "This member keeps their overview private."}
              </p>
            ))}
          <section aria-label="Member posts" className="space-y-4 py-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">
                {view === "posts" ? "Posts" : "Recent posts"}
              </h2>
              {timeline?.posts.length ? (
                <Link href={"/feed?member=" + profile.id} className={quietInk}>
                  Open in Feed ↗
                </Link>
              ) : null}
            </div>
            {visiblePosts.length ? (
              <ul className="divide-y divide-foreground/15 border-y border-foreground/15">
                {visiblePosts.map((post) => (
                  <li key={post.id} className="space-y-2 py-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <time dateTime={post.created}>
                        {formatSocialTime(post.created)}
                      </time>
                      {post.destination && post.destination !== "feed" && (
                        <Link
                          href={
                            "/communities/" +
                            encodeURIComponent(post.destination)
                          }
                          className="font-semibold underline underline-offset-4"
                        >
                          Community
                        </Link>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {post.body}
                    </p>
                    {post.title && (
                      <p className="text-sm font-semibold text-muted-foreground">
                        {post.title}
                      </p>
                    )}
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground tabular-nums">
                      <Heart aria-hidden size={16} />
                      {post.hearts} {post.hearts === 1 ? "heart" : "hearts"}
                      <MessageCircle aria-hidden size={16} className="ml-2" />
                      {post.commentCount}{" "}
                      {post.commentCount === 1 ? "reply" : "replies"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No visible posts yet.</p>
            )}
            {!view && !!timeline?.posts.length && (
              <Link href={path + "?view=posts"} className={quietInk}>
                View all posts
              </Link>
            )}
            {view === "posts" && timeline?.more && (
              <Link href={"/feed?member=" + profile.id} className={quietInk}>
                View all visible posts
              </Link>
            )}
          </section>
        </>
      )}
    </section>
  );
}
