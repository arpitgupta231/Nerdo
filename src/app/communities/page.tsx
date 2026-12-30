import { Suspense } from "react";
import { MemberLoading } from "@/components/member-loading";
import { redirect } from "next/navigation";
import { Communities } from "@/components/communities";
import { via } from "@/lib/return-route";
import { discoveryPage } from "@/modules/discovery";
import { getViewer } from "@/modules/viewer";

export const metadata = { title: "Communities & taste matches" };

export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", "/communities"));
  if (!viewer.profile) redirect(via("/onboarding", "/communities"));
  return (
    <Suspense fallback={<MemberLoading page="communities" />}>
      <Directory id={viewer.id} />
    </Suspense>
  );
}

async function Directory({ id }: { id: string }) {
  return <Communities {...await discoveryPage(id)} />;
}
