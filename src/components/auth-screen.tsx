import { destination, via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getViewer } from "@/modules/viewer";
import { AccountForm, PasswordField } from "@/components/account-form";
import { Input } from "@/components/ui/input";
import { GoogleButton } from "./google-button";
import { googleEnabled } from "@/modules/google";

function RecordSleeve() {
  return (
    <div
      aria-hidden
      className="hidden -rotate-3 self-center border-2 border-ink bg-primary text-ink shadow-[5px_6px_0_var(--print-shadow)] md:block"
    >
      <div className="flex items-center justify-between gap-4 border-b-2 bg-paper px-4 py-2 font-mono text-xs font-bold tracking-widest">
        NERDO RECORDS <span className="h-1 grow border-y" /> SIDE B
      </div>
      <div className="relative isolate overflow-hidden">
        <svg
          viewBox="0 0 400 400"
          className="absolute inset-0 -z-10 w-full fill-none stroke-ink/40"
        >
          {Array.from({ length: 25 }, (_, i) => (
            <circle
              key={i}
              cx="200"
              cy="200"
              r={100 + i * 8}
              strokeWidth={i % 5 ? 1 : 3}
            />
          ))}
        </svg>
        <Image
          src="/groove.svg"
          alt=""
          width={580}
          height={540}
          className="aspect-square w-full object-contain"
          unoptimized
        />
      </div>
    </div>
  );
}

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
    <section className="mx-auto grid w-full max-w-sm items-center md:max-w-4xl md:grid-cols-[1fr_minmax(21rem,24rem)] md:gap-16 lg:gap-24">
      <RecordSleeve />
      <div className="min-w-0">
        <h1 className="mb-6 text-4xl sm:text-5xl">
          {signup ? "Join Nerdo." : "Welcome back."}
        </h1>
        {oauthFailed && (
          <p
            role="alert"
            className="mb-5 border-l-2 border-destructive pl-3 text-sm font-semibold text-destructive"
          >
            Google sign-in didn’t finish. Try again or use email.
          </p>
        )}
        {(await googleEnabled()) && <GoogleButton returnTo={returnTo} />}
        <AccountForm
          returnTo={returnTo}
          action={signup ? "signup" : "login"}
          label={signup ? "Create account" : "Log in"}
        >
          <div className="space-y-2">
            <label htmlFor="auth-email" className="block font-bold">
              Email
            </label>
            <Input
              id="auth-email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              type="email"
              required
              maxLength={254}
            />
          </div>
          <PasswordField signup={signup} />
        </AccountForm>
        <p className="mt-4 text-center text-sm">
          {signup ? "Already a member?" : "New to Nerdo?"}{" "}
          <Link
            href={via(signup ? "/login" : "/signup", returnTo)}
            className="inline-flex min-h-11 items-center font-bold underline decoration-primary decoration-2 underline-offset-4 hover:decoration-current"
          >
            {signup ? "Log in" : "Create an account"}
          </Link>
        </p>
        <p className="mt-3 border-t border-foreground/15 pt-4 text-sm leading-relaxed text-muted-foreground">
          By continuing, you agree to our{" "}
          <Link
            href="/terms"
            className="font-bold underline underline-offset-4"
          >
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
      </div>
    </section>
  );
}
