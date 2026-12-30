import { Suspense } from "react";
import { MemberLoading } from "@/components/member-loading";
import { via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { portraitFor } from "@/modules/taste-repository";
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
        <Matching id={viewer.id} />
      ) : (
        <Portrait id={viewer.id} username={viewer.profile.username} />
      )}
    </Suspense>
  );
}

async function Portrait({ id, username }: { id: string; username: string }) {
  return <TastePortrait username={username} portrait={await portraitFor(id)} />;
}

async function Matching({ id }: { id: string }) {
  const { data, suggestions } = await discoveryPage(id);
  return (
    <article className="mx-auto mb-auto w-full max-w-4xl space-y-8 sm:space-y-7">
      <header>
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
