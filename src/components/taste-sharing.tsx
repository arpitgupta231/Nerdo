"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SharedPortrait } from "@/modules/shared-taste";
import { accent, quietDanger } from "./ui/editorial-styles";
import { SharedTaste } from "./shared-taste";

export function TasteSharing({
  state,
}: {
  state: { shared: boolean; joined: boolean; preview: SharedPortrait | null };
}) {
  const router = useRouter();
  const [shared, setShared] = useState(state.shared);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save() {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/v1/taste/sharing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shared: !shared }),
      });
      if (!response.ok) throw new Error();
      setShared(!shared);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 border-t-2 border-foreground pt-5">
      <h2 className="text-3xl">Taste on your profile</h2>
      <p role="status" className="font-bold">
        {shared
          ? state.preview
            ? "Sharing with Feed members"
            : "Sharing on · Hidden until eligible"
          : "Private"}
      </p>
      <p className="max-w-prose text-sm">
        If you share, other Feed members see this summary as it updates with
        your activity. It excludes titles, ratings, notes and reviews. Blocking
        or leaving Feed removes access.
      </p>
      {state.preview ? (
        <div className="border-l-4 border-primary bg-foreground/5 p-4 sm:p-6">
          <p className="mb-3 text-xs font-bold tracking-widest uppercase">
            Profile preview
          </p>
          <SharedTaste portrait={state.preview} />
        </div>
      ) : (
        <p>
          {state.joined
            ? "Log at least six distinct titles you like. Each medium needs three positive titles and a clear favourite medium or a mix of all three."
            : "Join Feed to preview and share your taste."}
        </p>
      )}
      {(shared || state.preview) && (
        <button
          type="button"
          disabled={busy}
          className={shared ? quietDanger : accent}
          onClick={save}
        >
          {busy
            ? "Saving…"
            : shared
              ? "Stop sharing taste"
              : "Share taste on my profile"}
        </button>
      )}
      {error && (
        <p role="alert">
          Couldn’t confirm the change. Refresh to check your sharing status.
        </p>
      )}
    </section>
  );
}
