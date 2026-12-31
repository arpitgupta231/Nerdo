import { notFound, redirect } from "next/navigation";
import { MemberFeed } from "@/components/feed";
import { via } from "@/lib/return-route";
import { communityHref } from "@/modules/community-contract";
import {
  communityBySlug,
  communityRegistryFor,
} from "@/modules/community-repository";
import { community } from "@/modules/discovery-contract";
import { attachment, feedQuery } from "@/modules/feed-contract";
import { readFeed } from "@/modules/feed";
import { getViewer } from "@/modules/viewer";

export const metadata = { title: "Community" };

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const { slug } = await params;
  if (!community.safeParse(slug).success) notFound();
  const { kind, id, before, last, ...unknown } = await searchParams;
  if (Object.keys(unknown).length) notFound();
  const attached = attachment.safeParse({ kind, id });
  const query = feedQuery.safeParse({ community: slug, before, last });
  if (!query.success || ((kind || id) && !attached.success)) notFound();

  const returnParams = new URLSearchParams(
    attached.success ? attached.data : {},
  );
  if (query.data.before && query.data.last) {
    returnParams.set("before", query.data.before);
    returnParams.set("last", query.data.last);
  }
  const path =
    communityHref(slug) + (returnParams.size ? "?" + returnParams : "");
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", path));
  if (!viewer.profile) redirect(via("/onboarding", path));
  const record = await communityBySlug(viewer.id, slug);
  if (!record) notFound();
  const [data, registry] = await Promise.all([
    readFeed(viewer.id, query.data),
    communityRegistryFor(viewer.id),
  ]);
  const directory = registry.items.some((item) => item.slug === slug)
    ? registry.items
    : [...registry.items, record];
  return (
    <MemberFeed
      data={data}
      joinedCommunities={registry.joined}
      communityDirectory={directory}
      communityRecord={record}
      handle={viewer.profile.username}
      query={query.data}
      attachment={attached.data}
    />
  );
}
