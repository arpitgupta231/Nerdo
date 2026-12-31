import { Fragment } from "react";
import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import {
  AccountForm,
  BioField,
  OnboardingForms,
} from "@/components/account-form";
import { Input } from "@/components/ui/input";
import { AtSign, Disc3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Rule } from "@/components/ui/editorial";

export async function ProfileEditor({
  returnTo,
  onboarding = false,
}: {
  returnTo?: string;
  onboarding?: boolean;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", onboarding ? returnTo : "/profile/edit"));
  const { profile } = viewer;
  if (onboarding && profile) redirect(destination(returnTo) ?? "/profile");
  if (!onboarding && !profile) redirect(via("/onboarding", "/profile/edit"));
  const Forms = onboarding ? OnboardingForms : Fragment;
  return (
    <section className="mx-auto mb-auto w-full max-w-lg">
      <header className="space-y-2 pb-6">
        <p className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
          <Disc3 size={24} className="fill-primary text-ink" aria-hidden />
          {onboarding ? "Welcome to Nerdo" : "My profile"}
        </p>
        <h1 className="text-4xl sm:text-5xl">
          {onboarding ? "Make it yours." : "Edit profile"}
        </h1>
        {onboarding && (
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            Pick a name and username. Your name and bio stay private until you
            share your overview.
          </p>
        )}
      </header>
      <Rule className="mb-6" />
      <Forms>
        <AccountForm
          returnTo={returnTo}
          action="save"
          label={onboarding ? "Create profile" : "Save changes"}
        >
          <div className="space-y-2">
            <label htmlFor="profile-display-name" className="block font-bold">
              Display name
            </label>
            <Input
              id="profile-display-name"
              name="display_name"
              required
              maxLength={60}
              defaultValue={profile?.display_name}
              autoComplete="nickname"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="profile-username" className="block font-bold">
              Username
            </label>
            <div className="relative">
              <AtSign
                size={17}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                className="pl-10"
                id="profile-username"
                name="username"
                required
                minLength={3}
                maxLength={24}
                pattern="[a-z0-9_]{3,24}"
                title="Use 3–24 lowercase letters, numbers or underscores."
                aria-describedby="profile-username-hint"
                defaultValue={profile?.username}
                autoCapitalize="none"
                spellCheck={false}
              />
            </div>
            <p
              id="profile-username-hint"
              className="text-sm font-medium text-muted-foreground"
            >
              Use 3–24 lowercase letters, numbers or underscores.{" "}
              {onboarding
                ? "Members see this username if you join Feed."
                : "Changing this also updates your Feed handle."}
            </p>
          </div>
          <BioField initial={profile?.bio} />
        </AccountForm>
        <div className="mt-3">
          {onboarding ? (
            <AccountForm action="logout" label="Log out" />
          ) : (
            <Button asChild variant="ghost" className="w-full">
              <Link href="/profile">Cancel</Link>
            </Button>
          )}
        </div>
      </Forms>
    </section>
  );
}
