import { Suspense } from "react";
import { MemberLoading } from "@/components/member-loading";
import { redirect } from "next/navigation";
import { Communities } from "@/components/communities";
import { via } from "@/lib/return-route";
import { communityRegistryFor } from "@/modules/community-repository";
import { getViewer } from "@/modules/viewer";

export const metadata = { title: "Feed communities" };

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", "/feed/communities"));
  if (!viewer.profile) redirect(via("/onboarding", "/feed/communities"));
  return (
    <Suspense fallback={<MemberLoading page="communities" />}>
      <Directory id={viewer.id} />
    </Suspense>
  );
}

async function Directory({ id }: { id: string }) {
  return <Communities data={await communityRegistryFor(id)} />;
}
