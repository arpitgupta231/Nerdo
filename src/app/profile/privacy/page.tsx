import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { asViewer } from "@/lib/database";
import { via } from "@/lib/return-route";
import { getViewer } from "@/modules/viewer";
import { ProfilePrivacyControls } from "@/components/profile-privacy-controls";
import { quietInk } from "@/components/ui/editorial-styles";

export const metadata = { title: "Privacy & blocks" };
export default async function ProfilePrivacyPage() {
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", "/profile/privacy"));
  if (!viewer.profile) redirect(via("/onboarding", "/profile/privacy"));
  const state = await asViewer(viewer.id, async (db) => {
    const [row] = await db.$queryRaw<
      { joined: boolean; blocks: string[] }[]
    >`select exists(select from expression.members where id=auth.uid()) joined,
      array(select target from expression.blocks where owner=auth.uid() order by target) blocks`;
    return row;
  });
  return (
    <section className="mx-auto mb-auto w-full max-w-xl space-y-5">
      <Link href="/profile" className={quietInk}>
        <ArrowLeft size={17} aria-hidden />
        Back to profile
      </Link>
      <h1 className="text-4xl sm:text-5xl">Privacy &amp; blocks</h1>
      <ProfilePrivacyControls joined={state.joined} blocks={state.blocks} />
      <Link href="/privacy" className={quietInk}>
        Read the privacy notice
      </Link>
    </section>
  );
}
