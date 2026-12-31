"use client";
import { via } from "@/lib/return-route";
import { useState } from "react";
import { Button } from "@/components/ui/button";
export function GoogleButton({ returnTo }: { returnTo?: string }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signIn() {
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch(via("/api/v1/auth/google", returnTo), {
        method: "POST",
      });
      if (!response.ok) throw new Error();
      const { data } = await response.json();
      window.location.assign(data.url);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }
  return (
    <div className="mb-8 sm:mb-6">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={signIn}
        disabled={pending}
      >
        {pending ? "Connecting…" : "Continue with Google"}
      </Button>
      {failed && (
        <p
          role="alert"
          className="mt-3 border-l-2 border-destructive pl-3 text-sm font-semibold text-destructive"
        >
          Couldn’t start Google sign-in. Try again or use email.
        </p>
      )}
      <div className="mt-6 flex items-center gap-3 text-sm sm:mt-5 text-muted-foreground">
        <hr className="flex-1 border-foreground/25" />
        or use email
        <hr className="flex-1 border-foreground/25" />
      </div>
    </div>
  );
}
