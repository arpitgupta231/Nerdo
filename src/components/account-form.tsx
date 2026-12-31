"use client";

import { destination, via } from "@/lib/return-route";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { accent } from "./ui/editorial-styles";
import { Button } from "@/components/ui/button";
import { Input, fieldClass } from "@/components/ui/input";
import { Eye, EyeOff, MailCheck } from "lucide-react";

type Action = "login" | "signup" | "logout" | "save";

const pendingLabel = {
  login: "Logging in…",
  signup: "Creating account…",
  logout: "Logging out…",
  save: "Saving profile…",
};

export function PasswordField({ signup }: { signup: boolean }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="space-y-2">
      <label htmlFor="auth-password" className="block font-bold">
        Password
      </label>
      <div className="relative">
        <Input
          id="auth-password"
          name="password"
          type={visible ? "text" : "password"}
          className="pr-14"
          autoComplete={signup ? "new-password" : "current-password"}
          autoCapitalize="none"
          spellCheck={false}
          minLength={signup ? 8 : 1}
          maxLength={signup ? 72 : 1024}
          aria-describedby={signup ? "auth-password-hint" : undefined}
          required
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls="auth-password"
          className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-offset-0"
          onClick={() => setVisible(!visible)}
        >
          <Icon size={19} aria-hidden />
        </button>
      </div>
      {signup && (
        <p
          id="auth-password-hint"
          className="text-sm font-medium text-muted-foreground"
        >
          Use at least 8 characters.
        </p>
      )}
    </div>
  );
}

export function BioField({ initial = "" }: { initial?: string }) {
  const [length, setLength] = useState(initial.length);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <label htmlFor="profile-bio" className="font-bold">
          Bio{" "}
          <span className="font-medium text-muted-foreground">(optional)</span>
        </label>
        <span
          id="bio-count"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {length} / 240<span className="sr-only"> characters</span>
        </span>
      </div>
      <textarea
        id="profile-bio"
        className={fieldClass}
        name="bio"
        rows={3}
        maxLength={240}
        aria-describedby="bio-count"
        placeholder="What do you keep coming back to?"
        defaultValue={initial}
        onChange={(event) => setLength(event.currentTarget.value.length)}
      />
    </div>
  );
}

const ProfilePending = createContext<((pending: boolean) => void) | null>(null);

export function OnboardingForms({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState(false);
  return (
    <ProfilePending.Provider value={setPending}>
      <fieldset className="min-w-0" disabled={pending}>
        {children}
      </fieldset>
    </ProfilePending.Provider>
  );
}

export function AccountForm({
  returnTo,
  action,
  label,
  fullWidth = true,
  children,
}: {
  returnTo?: string;
  action: Action;
  label: string;
  fullWidth?: boolean;
  children?: ReactNode;
}) {
  const setProfilePending = useContext(ProfilePending);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const confirmRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (confirm) confirmRef.current?.focus();
    if (error) errorRef.current?.focus();
  }, [confirm, error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    if (
      action === "signup" &&
      new TextEncoder().encode(String(fields.password)).length > 72
    ) {
      setError("Your password exceeds 72 bytes. Try a shorter password.");
      return;
    }
    setPending(true);
    setProfilePending?.(true);
    try {
      const save = action === "save";
      const response = await fetch(
        save ? "/api/v1/me" : "/api/v1/auth/" + action,
        {
          method: save ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fields),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401 && save)
          window.location.replace(
            via("/login", returnTo ?? window.location.pathname),
          );
        else setError(result.error?.message ?? "Please try again.");
      } else if (action === "signup" && !result.data.authenticated) {
        setConfirm(true);
      } else {
        // Discard any prefetched server components from the previous session.
        window.location.replace(
          action === "logout"
            ? "/"
            : save
              ? (destination(returnTo) ?? "/profile")
              : via("/profile", returnTo),
        );
        return;
      }
    } catch {
      setError("Couldn’t reach Nerdo. Check your connection and try again.");
    }
    setPending(false);
    setProfilePending?.(false);
  }

  if (confirm)
    return (
      <div
        ref={confirmRef}
        tabIndex={-1}
        role="status"
        className="space-y-4 border-y border-foreground/20 py-5"
      >
        <h2 className="flex items-center gap-3 text-2xl">
          <MailCheck aria-hidden />
          Check your inbox
        </h2>
        <p className="leading-relaxed">
          Follow the confirmation link in your email before logging in. If you
          already have an account, log in directly.
        </p>
        <Button asChild>
          <Link href={via("/login", returnTo)}>Go to log in</Link>
        </Button>
      </div>
    );

  return (
    <form
      className={fullWidth ? "space-y-5" : "min-w-0 max-w-full space-y-3"}
      onSubmit={submit}
      method="post"
      aria-busy={pending}
    >
      {children && (
        <fieldset disabled={pending} className="min-w-0 space-y-5">
          {children}
        </fieldset>
      )}
      {error && (
        <p
          ref={errorRef}
          tabIndex={-1}
          className="border-l-2 border-destructive pl-3 wrap-anywhere text-sm font-semibold text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      {action === "save" ? (
        <button type="submit" disabled={pending} className={accent + " w-full"}>
          {pending ? pendingLabel[action] : label}
        </button>
      ) : (
        <Button
          type="submit"
          disabled={pending}
          variant={action === "logout" ? "ghost" : "default"}
          className={fullWidth ? "w-full" : "-mx-3 px-3"}
        >
          {pending ? pendingLabel[action] : label}
        </Button>
      )}
    </form>
  );
}
