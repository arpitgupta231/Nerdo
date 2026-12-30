import { Suspense } from "react";
import { MemberLoading } from "@/components/member-loading";
import { redirect } from "next/navigation";
import { Communities } from "@/components/communities";
import { via } from "@/lib/return-route";
import { discoveryFor } from "@/modules/discovery-repository";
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
  const { participating, communities } = await discoveryFor(id);
  return <Communities data={{ participating, communities }} />;
}
