import { Suspense } from "react";
import { MemberLoading } from "@/components/member-loading";
import { via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { portraitFor } from "@/modules/taste-repository";
import { TastePortrait } from "@/components/culture/taste-portrait";

export const metadata = { title: "My taste" };
export default async function Taste() {
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", "/taste"));
  if (!viewer.profile) redirect(via("/onboarding", "/taste"));
  return (
    <Suspense fallback={<MemberLoading page="taste" />}>
      <Portrait id={viewer.id} username={viewer.profile.username} />
    </Suspense>
  );
}

async function Portrait({ id, username }: { id: string; username: string }) {
  return <TastePortrait username={username} portrait={await portraitFor(id)} />;
}
