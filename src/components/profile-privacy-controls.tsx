"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { danger, quietDanger, quietInk, Sheet } from "./ui/editorial";
import type { Command } from "@/modules/feed-contract";

export function ProfilePrivacyControls({
  joined,
  blocks,
}: {
  joined: boolean;
  blocks: string[];
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const leave = useRef<HTMLButtonElement>(null);
  function dismiss() {
    if (busy) return;
    setNotice("");
    setConfirm(false);
  }
  function send(command: Command) {
    if (busy) return;
    setNotice("");
    start(async () => {
      try {
        const response = await fetch("/api/v1/feed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(command),
        });
        const result = await response.json();
        if (!response.ok || result.data?.ok !== true) {
          setNotice(result.error?.message ?? "Couldn’t save. Try again.");
          return;
        }
        setNotice(
          command.action === "leave" ? "You left Feed." : "Member unblocked.",
        );
        setConfirm(false);
        router.refresh();
      } catch {
        setNotice("Couldn’t save. Try again.");
      }
    });
  }
  return (
    <>
      <section className="space-y-3 border-y border-foreground/20 py-5">
        <h2 className="text-2xl">Blocked members</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Blocking removes both follows and hides each other’s profiles, posts,
          replies and reactions.
        </p>
        {blocks.length ? (
          <ul className="divide-y divide-foreground/15">
            {blocks.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  disabled={busy}
                  className={quietInk}
                  onClick={() => send({ action: "unblock", id })}
                >
                  Unblock member …{id.slice(-6)}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm font-semibold">No blocked members.</p>
        )}
      </section>
      {joined && (
        <section className="space-y-3 border-b border-foreground/20 pb-5">
          <h2 className="text-2xl">Feed participation</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Leaving permanently removes your Feed activity and turns off
            overview sharing. Your Library and blocks stay intact.
          </p>
          <button
            type="button"
            ref={leave}
            className={quietDanger}
            disabled={busy}
            onClick={() => {
              setNotice("");
              setConfirm(true);
            }}
          >
            Leave and erase activity
          </button>
        </section>
      )}
      {!confirm && notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {confirm && (
        <Sheet
          title="Leave Feed?"
          description="Delete your posts, comments, reactions, follows, community memberships and matching picks? Your library and blocks stay intact. Your overview sharing also turns off."
          close={dismiss}
          returnFocus={() => leave.current?.focus()}
        >
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={quietInk}
              disabled={busy}
              onClick={dismiss}
            >
              Cancel
            </button>
            <button
              type="button"
              className={danger}
              disabled={busy}
              onClick={() => send({ action: "leave" })}
            >
              {busy ? "Leaving…" : "Leave and erase activity"}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
