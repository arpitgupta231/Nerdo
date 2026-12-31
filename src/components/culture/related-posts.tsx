"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { useViewerScope } from "@/components/navigation";
import { formatSocialTime } from "@/lib/social-time";
import {
  relatedPostsData,
  type RelatedPostsData,
  type RelatedPostsQuery,
} from "@/modules/related-posts-contract";
import { Remote } from "./remote";

const audiences = {
  private: "Only me",
  mutuals: "Mutuals",
  members: "Members",
} as const;

export function RelatedPostsList({
  data,
  label = "Related posts & reviews",
}: {
  data: RelatedPostsData;
  label?: string;
}) {
  // Fail closed if a stale API response does not match the expected contract.
  const posts = relatedPostsData.safeParse(data).data?.posts;
  if (!posts?.length) return null;
  return (
    <section aria-label={label} className="mt-7 border-t-2 pt-6 sm:mt-5">
      <div className="flex items-center gap-3">
        <MessageSquare aria-hidden className="size-6 text-primary" />
        <h2 className="text-2xl">{label}</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Posts tagged with this title that you can see.
      </p>
      <ul className="mt-3 divide-y divide-foreground/15">
        {posts.map((post) => (
          <li key={post.id} className="space-y-2 py-4 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-x-3 text-sm">
              <Link
                href={"/feed?member=" + post.author}
                prefetch={false}
                className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline"
              >
                @{post.handle}
              </Link>
              <time className="text-muted-foreground" dateTime={post.created}>
                {formatSocialTime(post.created)}
              </time>
              <span className="rounded-full border border-foreground/20 px-2 py-1 text-xs font-semibold">
                {audiences[post.audience]}
              </span>
            </div>
            <p className="max-w-prose leading-relaxed whitespace-pre-wrap">
              {post.body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RelatedPosts({
  kind,
  id,
  label,
}: RelatedPostsQuery & { label?: string }) {
  const viewerScope = useViewerScope();
  return (
    <Remote<RelatedPostsData>
      key={viewerScope}
      path={"related-posts?" + new URLSearchParams({ kind, id })}
      loading={<></>}
      failureDisclosure="Related posts temporarily unavailable"
    >
      {(data) => <RelatedPostsList data={data} label={label} />}
    </Remote>
  );
}
