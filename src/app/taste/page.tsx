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
    <TastePortrait
      username={viewer.profile.username}
      portrait={await portraitFor(viewer.id)}
    />
  );
}
