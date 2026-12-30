import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import { AccountForm } from "@/components/account-form";
import { Input } from "@/components/ui/input";

import { GoogleButton } from "./google-button";
import { googleEnabled } from "@/modules/google";

export async function AuthScreen({
  returnTo,
  signup = false,
  oauthFailed = false,
}: {
  returnTo?: string;
  signup?: boolean;
  oauthFailed?: boolean;
}) {
  const viewer = await getViewer();
  if (viewer)
    redirect(
      viewer.profile
        ? (destination(returnTo) ?? "/profile")
        : via("/onboarding", returnTo),
    );
  return (
    <section className="mx-auto w-full max-w-sm">
      <h1 className="mb-8 text-4xl sm:mb-8 sm:text-5xl">
        {signup ? "Join Nerdo." : "Welcome back."}
      </h1>
      {oauthFailed && (
        <p
          role="alert"
          className="mb-4 font-semibold text-destructive max-sm:mb-6"
        >
          Google sign-in didn’t finish. Try again or use email.
        </p>
      )}
      <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
        By creating or signing into an account, you agree to our{" "}
        <Link href="/terms" className="font-bold underline underline-offset-4">
          Terms
        </Link>
        . Read our{" "}
        <Link
          href="/privacy"
          className="font-bold underline underline-offset-4"
        >
          Privacy notice
        </Link>
        .
      </p>
      {(await googleEnabled()) && <GoogleButton returnTo={returnTo} />}
      <AccountForm
        returnTo={returnTo}
        action={signup ? "signup" : "login"}
        label={signup ? "Create account" : "Log in"}
      >
        <div className="space-y-3 sm:space-y-2">
          <label htmlFor="auth-email" className="block font-bold">
            Email
          </label>
          <Input
            id="auth-email"
            name="email"
            autoComplete="email"
            type="email"
            required
            maxLength={254}
          />
        </div>
        <div className="space-y-3 sm:space-y-2">
          <label htmlFor="auth-password" className="block font-bold">
            Password
          </label>
          <Input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : 1}
            maxLength={signup ? 72 : 1024}
            aria-describedby={signup ? "auth-password-hint" : undefined}
            required
          />
          {signup && (
            <p
              id="auth-password-hint"
              className="text-sm font-medium text-muted-foreground"
            >
              Use at least 8 characters.
            </p>
          )}
        </div>
      </AccountForm>
      <p className="mt-8 text-center sm:mt-6">
        {signup ? "Already a member?" : "New to Nerdo?"}{" "}
        <Link
          href={via(signup ? "/login" : "/signup", returnTo)}
          className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
        >
          {signup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
