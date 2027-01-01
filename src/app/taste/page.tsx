import { Suspense } from "react";
import { LockKeyhole } from "lucide-react";
import { MemberLoading } from "@/components/member-loading";
import { via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { portraitFor } from "@/modules/taste-repository";
import { tasteSharingFor } from "@/modules/taste-sharing-repository";
import { TasteSharing } from "@/components/taste-sharing";
import { discoveryPage } from "@/modules/discovery";
import { TasteMatching } from "@/components/communities";
import {
  TastePortrait,
  TasteSections,
} from "@/components/culture/taste-portrait";

export const metadata = { title: "My taste" };
export default async function Taste({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const matching = (await searchParams).view === "matching";
  const url = matching ? "/taste?view=matching" : "/taste";
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", url));
  if (!viewer.profile) redirect(via("/onboarding", url));
  return (
    <Suspense fallback={<MemberLoading page="taste" />}>
      {matching ? (
        <Matching id={viewer.id} username={viewer.profile.username} />
      ) : (
        <Portrait id={viewer.id} username={viewer.profile.username} />
      )}
    </Suspense>
  );
}

async function Portrait({ id, username }: { id: string; username: string }) {
  const [portrait, state] = await Promise.all([
    portraitFor(id),
    tasteSharingFor(id).catch(() => null),
  ]);
  return (
    <TastePortrait
      username={username}
      portrait={portrait}
      sharing={
        state ? (
          <TasteSharing state={state} />
        ) : (
          <p role="status">Taste sharing is unavailable. Try again later.</p>
        )
      }
    />
  );
}

async function Matching({ id, username }: { id: string; username: string }) {
  const { data, suggestions } = await discoveryPage(id);
  return (
    <article className="mx-auto mb-auto w-full max-w-4xl space-y-8 sm:space-y-7">
      <header>
        <p className="mb-3 flex items-center gap-2 text-sm font-bold wrap-anywhere">
          <LockKeyhole aria-hidden size={15} className="shrink-0" />@{username}{" "}
          · Only you
        </p>
        <h1 className="text-5xl sm:text-7xl">
          Your taste<span className="text-primary">.</span>
        </h1>
      </header>
      <TasteSections active="matching" />
      <TasteMatching
        data={{
          participating: data.participating,
          genres: data.genres,
          matches: data.matches,
        }}
        suggestions={suggestions}
      />
    </article>
  );
}
