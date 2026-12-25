import { Fragment } from "react";
import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import { AccountForm, OnboardingForms } from "@/components/account-form";
import { Input, fieldClass } from "@/components/ui/input";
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
        <p className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
          {onboarding ? "Welcome" : "My profile"}
        </p>
        <h1 className="text-4xl sm:text-5xl">
          {onboarding ? "Make it yours." : "Edit profile"}
        </h1>
        {onboarding && (
          <p className="max-w-prose text-sm text-muted-foreground sm:text-base">
            Pick a handle and name to finish setting up your space.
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
            <Input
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
            <p
              id="profile-username-hint"
              className="text-sm font-medium text-muted-foreground"
            >
              Use 3–24 lowercase letters, numbers or underscores.
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="profile-bio" className="block font-bold">
              Bio{" "}
              <span className="font-medium text-muted-foreground">
                (optional)
              </span>
            </label>
            <textarea
              id="profile-bio"
              className={fieldClass}
              name="bio"
              rows={3}
              maxLength={240}
              placeholder="What do you keep coming back to?"
              defaultValue={profile?.bio}
            />
          </div>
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
