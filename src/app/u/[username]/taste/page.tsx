import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { memberProfileFor } from "@/modules/people";
import { memberHandle, memberProfilePath } from "@/modules/people-contract";
import { sharedTasteFor } from "@/modules/taste-sharing-repository";
import { SharedTaste } from "@/components/shared-taste";
import { via } from "@/lib/return-route";

export const metadata = { title: "Shared taste", robots: { index: false } };
export default async function PublicTaste({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  if (!memberHandle(username)) notFound();
  const path = memberProfilePath(username);
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", path + "/taste"));
  if (!viewer.profile) redirect(via("/onboarding", path + "/taste"));
  if (viewer.profile.username === username) redirect("/taste");
  const profile = await memberProfileFor(viewer.id, username);
  if (!profile) notFound();
  const portrait = await sharedTasteFor(viewer.id, profile.id);
  if (!portrait) notFound();
  return (
    <article className="mx-auto mb-auto w-full max-w-2xl space-y-6 wrap-anywhere">
      <header className="border-b-2 border-foreground pb-4">
        <Link
          href={path}
          prefetch={false}
          className="inline-flex min-h-11 items-center font-bold hover:underline"
        >
          ← @{profile.handle}
        </Link>
        <h1 className="text-xs font-bold tracking-widest uppercase">
          Shared taste
        </h1>
      </header>
      <SharedTaste portrait={portrait} />
    </article>
  );
}
