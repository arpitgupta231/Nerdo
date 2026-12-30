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

type Action = "login" | "signup" | "logout" | "save";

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

  useEffect(() => {
    if (confirm) confirmRef.current?.focus();
  }, [confirm]);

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
        className="space-y-7 sm:space-y-5"
      >
        <p>
          Check your inbox for a confirmation link before logging in. If you
          already have an account, log in directly.
        </p>
        <Button asChild>
          <Link href={via("/login", returnTo)}>Go to log in</Link>
        </Button>
      </div>
    );

  return (
    <form
      className={
        fullWidth ? "space-y-7 sm:space-y-5" : "min-w-0 max-w-full space-y-3"
      }
      onSubmit={submit}
      method="post"
      aria-busy={pending}
    >
      {children && (
        <fieldset disabled={pending} className="min-w-0 space-y-7 sm:space-y-5">
          {children}
        </fieldset>
      )}
      {error && (
        <p
          className="wrap-anywhere font-semibold text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
      {action === "save" ? (
        <button type="submit" disabled={pending} className={accent + " w-full"}>
          {pending ? "Please wait…" : label}
        </button>
      ) : (
        <Button
          type="submit"
          disabled={pending}
          variant={action === "logout" ? "ghost" : "default"}
          className={fullWidth ? "w-full" : "-mx-3 px-3"}
        >
          {pending ? "Please wait…" : label}
        </Button>
      )}
    </form>
  );
}
