import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import { AccountForm } from "@/components/account-form";
import { Input, fieldClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
  return (
    <section className="mx-auto w-full max-w-md">
      <h1 className="mb-7 text-5xl">
        {onboarding ? "Make it yours." : "Edit profile"}
      </h1>
      <AccountForm
        returnTo={returnTo}
        action="save"
        label={onboarding ? "Create profile" : "Save changes"}
      >
        <label className="block space-y-2 font-bold">
          Display name
          <Input
            name="display_name"
            required
            maxLength={60}
            defaultValue={profile?.display_name}
            autoComplete="nickname"
          />
        </label>
        <label className="block space-y-2 font-bold">
          Username
          <Input
            name="username"
            required
            minLength={3}
            maxLength={24}
            pattern="[a-z0-9_]{3,24}"
            defaultValue={profile?.username}
            autoCapitalize="none"
            spellCheck={false}
          />
          <span className="block text-sm font-medium text-muted-foreground">
            Use 3–24 lowercase letters, numbers or underscores.
          </span>
        </label>
        <label className="block space-y-2 font-bold">
          Bio (optional)
          <textarea
            className={fieldClass}
            name="bio"
            rows={3}
            maxLength={240}
            placeholder="What do you keep coming back to?"
            defaultValue={profile?.bio}
          />
        </label>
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
    </section>
  );
}
