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
  return <Communities {...await discoveryPage(viewer.id)} />;
}
