"use client";

import Link from "next/link";
import { useState, type ReactNode, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type Action = "login" | "signup" | "logout" | "save";

export function AccountForm({
  action,
  label,
  children,
}: {
  action: Action;
  label: string;
  children?: ReactNode;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);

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
        if (response.status === 401 && save) window.location.replace("/login");
        else setError(result.error?.message ?? "Please try again.");
      } else if (action === "signup" && !result.data.authenticated) {
        setConfirm(true);
      } else {
        // Discard any prefetched server components from the previous session.
        window.location.replace(action === "logout" ? "/" : "/profile");
        return;
      }
    } catch {
      setError("Couldn’t reach Nerdo. Check your connection and try again.");
    }
    setPending(false);
  }

  if (confirm)
    return (
      <div role="status" className="space-y-5">
        <p>
          Check your inbox for a confirmation link before logging in. If you
          already have an account, log in directly.
        </p>
        <Button asChild>
          <Link href="/login">Go to log in</Link>
        </Button>
      </div>
    );

  return (
    <form className="space-y-5" onSubmit={submit} method="post">
      {children}
      {error && (
        <p className="font-semibold text-destructive" role="alert">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={pending}
        variant={action === "logout" ? "ghost" : "default"}
        className="w-full"
      >
        {pending ? "Please wait…" : label}
      </Button>
    </form>
  );
}
