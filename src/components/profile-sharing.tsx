"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { accent, quietInk } from "./ui/editorial-styles";

export function ProfileSharing({
  shared,
  handle,
}: {
  shared: boolean;
  handle: string;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState("");
  function change() {
    setNotice("");
    start(async () => {
      try {
        const response = await fetch("/api/v1/profile-sharing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ shared: !shared }),
        });
        const result = await response.json();
        if (!response.ok || result.data?.shared !== !shared) {
          setNotice("Couldn’t save. Try again.");
          return;
        }
        setNotice(shared ? "Overview is private." : "Overview is shared.");
        router.refresh();
      } catch {
        setNotice("Couldn’t save. Try again.");
      }
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        new URL("/u/" + encodeURIComponent(handle), window.location.origin)
          .href,
      );
      setNotice("Profile link copied.");
    } catch {
      setNotice("Couldn’t copy the link.");
    }
  }

  return (
    <section className="space-y-3 border-b border-foreground/20 py-6">
      <h2 className="text-xl">Share your overview</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {shared
          ? "Eligible Nerdo members can see your name, bio and up to three saved favourite films and albums. Your email, ratings, diary and Taste stay private."
          : "Your name, bio and favourite shelves are currently private. Share them with eligible Nerdo members only if you want to."}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={shared ? quietInk : accent}
          disabled={busy}
          aria-pressed={shared}
          onClick={change}
        >
          {busy
            ? "Saving…"
            : shared
              ? "Make overview private"
              : "Share overview"}
        </button>
        {shared && (
          <button type="button" className={accent} onClick={() => void copy()}>
            Copy profile link
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
    </section>
  );
}
