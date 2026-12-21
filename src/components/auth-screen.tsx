import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import { AccountForm } from "@/components/account-form";
import { Input } from "@/components/ui/input";

import { GoogleButton } from "./google-button";
import { googleEnabled } from "@/modules/google";

export async function AuthScreen({
  signup = false,
  oauthFailed = false,
}: {
  signup?: boolean;
  oauthFailed?: boolean;
}) {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.profile ? "/profile" : "/onboarding");
  return (
    <section className="mx-auto w-full max-w-sm">
      <h1 className="mb-8 text-5xl">
        {signup ? "Join Nerdo." : "Welcome back."}
      </h1>
      {oauthFailed && (
        <p role="alert" className="mb-4 text-destructive">
          Google sign-in didn’t finish. Try again or use email.
        </p>
      )}
      {(await googleEnabled()) && <GoogleButton />}
      <AccountForm
        action={signup ? "signup" : "login"}
        label={signup ? "Create account" : "Log in"}
      >
        <label className="block space-y-2 font-bold">
          Email
          <Input
            name="email"
            autoComplete="email"
            type="email"
            required
            maxLength={254}
          />
        </label>
        <label className="block space-y-2 font-bold">
          Password
          <Input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : 1}
            maxLength={signup ? 72 : 1024}
            required
          />
          {signup && (
            <span className="block text-sm font-medium text-muted-foreground">
              Use at least 8 characters.
            </span>
          )}
        </label>
      </AccountForm>
      <p className="mt-8 text-center">
        {signup ? "Already a member?" : "New to Nerdo?"}{" "}
        <Link
          href={signup ? "/login" : "/signup"}
          className="font-bold underline underline-offset-4"
        >
          {signup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
