"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, LockKeyhole, UsersRound } from "lucide-react";
import { memberProfilePath } from "@/modules/people-contract";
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
        new URL(memberProfilePath(handle), window.location.origin).href,
      );
      setNotice("Profile link copied.");
    } catch {
      setNotice("Couldn’t copy the link.");
    }
  }

  return (
    <section className="space-y-3 border-b border-foreground/20 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Profile overview</h2>
        <span className="inline-flex items-center gap-1.5 text-sm font-bold">
          {shared ? (
            <UsersRound size={16} aria-hidden />
          ) : (
            <LockKeyhole size={16} aria-hidden />
          )}
          {shared ? "Shared with members" : "Private"}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {shared
          ? "Eligible members can see your display name, bio and favourite shelves. Your email, ratings, diary and Taste stay private."
          : "Sharing lets eligible members see your display name, bio and favourite shelves. Your email, ratings, diary and Taste stay private."}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={shared ? quietInk : accent}
          disabled={busy}
          onClick={change}
        >
          {busy
            ? "Saving…"
            : shared
              ? "Make overview private"
              : "Share overview"}
        </button>
        {shared && (
          <button
            type="button"
            className={accent}
            disabled={busy}
            onClick={() => void copy()}
          >
            <Copy size={16} aria-hidden />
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
