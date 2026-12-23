import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { getViewer } from "@/modules/viewer";
import { AccountForm } from "@/components/account-form";
import { Button } from "@/components/ui/button";

export const metadata = { title: "My profile" };
export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const target = destination((await searchParams).returnTo);
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", target));
  const { profile } = viewer;
  if (!profile) redirect(via("/onboarding", target));
  if (target) redirect(target);
  return (
    <section className="mx-auto w-full max-w-md space-y-6 text-center wrap-anywhere">
      <div
        aria-hidden="true"
        className="mx-auto grid size-24 -rotate-6 place-items-center rounded-full border-2 bg-[#ffcb36] font-display text-5xl font-bold shadow-[4px_4px_0_var(--foreground)]"
      >
        {Array.from(profile.display_name)[0]?.toUpperCase()}
      </div>
      <div>
        <h1 className="text-5xl">{profile.display_name}</h1>
        <p className="mt-2 font-semibold text-muted-foreground">
          @{profile.username}
        </p>
      </div>
      {profile.bio && (
        <p className="text-lg whitespace-pre-wrap">{profile.bio}</p>
      )}
      <nav
        className="flex flex-wrap justify-center gap-x-5 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center font-bold underline underline-offset-4"
        aria-label="My culture"
      >
        <Link href="/taste">My taste</Link>
        <Link href="/library">My diary</Link>
        <Link href="/spotify" prefetch={false}>
          Private Spotify
        </Link>
      </nav>
      <Button asChild>
        <Link href="/profile/edit">
          <Pencil aria-hidden="true" />
          Edit profile
        </Link>
      </Button>
      <div className="border-t border-foreground/25 pt-5 text-muted-foreground">
        <p className="text-sm">{viewer.email}</p>
        <AccountForm action="logout" label="Log out" />
      </div>
    </section>
  );
}
