import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  ConnectionCounts,
  ConnectionList,
  MemberFollow,
} from "@/components/profile-connections";
import { Monogram, Rule } from "@/components/ui/editorial";
import { quietInk } from "@/components/ui/editorial-styles";
import { via } from "@/lib/return-route";
import { getViewer } from "@/modules/viewer";
import { memberConnectionsFor, memberProfileFor } from "@/modules/people";
import { memberHandle, memberProfilePath } from "@/modules/people-contract";
import { readFeed } from "@/modules/feed";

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
    (view !== undefined && view !== "followers" && view !== "following") ||
    (after !== undefined && (!view || !memberHandle(after)))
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
  const connections = view
    ? await memberConnectionsFor(viewer.id, profile.id, view, after)
    : null;
  const timeline = !view
    ? await readFeed(viewer.id, { member: profile.id })
    : null;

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
              <h1 className="mt-1 text-3xl min-[390px]:text-4xl sm:text-6xl">
                @{profile.handle}
              </h1>
            </div>
          </div>
          <MemberFollow profile={profile} />
        </div>
        <ConnectionCounts profile={profile} path={path} view={view} />
      </header>
      <Rule />
      <Link
        href={path}
        className={
          "inline-flex min-h-11 items-center border-b-[3px] border-transparent text-sm font-bold aria-[current]:border-primary aria-[current]:text-foreground " +
          quietInk
        }
        aria-current={!view ? "page" : undefined}
      >
        Posts
      </Link>
      {view && connections ? (
        <ConnectionList
          data={connections}
          view={view}
          path={path}
          viewerId={viewer.id}
          after={after}
        />
      ) : (
        <section aria-label="Member posts" className="space-y-4 py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl">Posts</h2>
            {timeline?.posts.length ? (
              <Link href={"/feed?member=" + profile.id} className={quietInk}>
                Discuss and interact
              </Link>
            ) : null}
          </div>
          {timeline?.posts.length ? (
            <ul className="divide-y divide-foreground/15 border-y border-foreground/15">
              {timeline.posts.map((post) => (
                <li key={post.id} className="space-y-2 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <time dateTime={post.created}>
                      {post.created.slice(0, 10)}
                    </time>
                    {post.destination && post.destination !== "feed" && (
                      <Link
                        href={
                          "/communities/" + encodeURIComponent(post.destination)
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
                  <p className="text-sm text-muted-foreground">
                    {post.hearts} hearts · {post.commentCount} replies
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No visible posts yet.</p>
          )}
          {timeline?.more && (
            <Link href={"/feed?member=" + profile.id} className={quietInk}>
              View all visible posts
            </Link>
          )}
        </section>
      )}
    </section>
  );
}
