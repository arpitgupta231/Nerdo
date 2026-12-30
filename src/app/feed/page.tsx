import { notFound, redirect } from "next/navigation";
import { via } from "@/lib/return-route";
import { getViewer } from "@/modules/viewer";
import { readFeed } from "@/modules/feed";
import { joinedCommunitiesFor } from "@/modules/discovery-repository";
import { attachment, feedQuery } from "@/modules/feed-contract";
import { MemberFeed } from "@/components/feed";
export const metadata = { title: "Member feed" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const { kind, id, ...filters } = await searchParams;
  const att = attachment.safeParse({ kind, id });
  const parsed = feedQuery.safeParse(filters);
  if (!parsed.success || ((kind || id) && !att.success)) notFound();
  const viewer = await getViewer();
  const params = new URLSearchParams(att.success ? att.data : {});
  if (parsed.data.media) params.set("media", parsed.data.media);
  if (parsed.data.following) params.set("following", "yes");
  if (parsed.data.community) params.set("community", parsed.data.community);
  const url = "/feed" + (params.size ? "?" + params : "");
  if (!viewer) redirect(via("/login", url));
  if (!viewer.profile) redirect(via("/onboarding", url));
  if (parsed.data.member?.toLowerCase() === viewer.id.toLowerCase()) {
    // Keep tagged drafts in Feed without requesting the author's timeline.
    if (att.success) redirect(url);
    const { media, before, last } = parsed.data;
    const posts = new URLSearchParams({ view: "posts" });
    if (media) posts.set("media", media);
    if (before && last) {
      posts.set("before", before);
      posts.set("last", last);
    }
    redirect("/profile?" + posts);
  }
  const [data, joinedCommunities] = await Promise.all([
    readFeed(viewer.id, parsed.data),
    joinedCommunitiesFor(viewer.id),
  ]);

  return (
    <MemberFeed
      data={data}
      joinedCommunities={joinedCommunities}
      handle={viewer.profile.username}
      query={parsed.data}
      attachment={att.data}
    />
  );
}
