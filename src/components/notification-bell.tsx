"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  notificationInbox,
  type NotificationInbox,
} from "@/modules/notifications";

export function NotificationBell() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<NotificationInbox | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    try {
      const result = await fetch("/api/v1/notifications", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!result.ok) throw new Error("Unavailable");
      const data = notificationInbox.parse((await result.json()).data);
      if (!controller.signal.aborted) {
        setInbox(data);
        setError(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        setInbox(null);
        setError(true);
      }
    }
  }, []);
  useEffect(() => {
    const pending = window.setTimeout(() => void refresh(), 0);
    function visible() {
      if (!document.hidden) void refresh();
    }
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(pending);
      active.current?.abort();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [path, refresh]);

  async function mark(ids: string[]) {
    if (busy || !ids.length) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/v1/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!response.ok) throw new Error("Unavailable");
      await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const unread = inbox?.unread ?? 0;
  const count = unread === 100 ? "99+" : String(unread);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setInbox(null);
          setError(false);
          void refresh();
        }
      }}
    >
      <Dialog.Trigger
        aria-label={
          unread ? "Notifications, " + count + " unread" : "Notifications"
        }
        className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/10"
      >
        <Bell aria-hidden size={21} />
        {!!unread && (
          <span
            aria-hidden
            className="absolute right-0 top-0 min-w-5 rounded-full bg-primary px-1 text-center text-[10px] leading-5 font-bold text-primary-foreground"
          >
            {count}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 h-[70dvh] w-[70vw] -translate-1/2 overflow-y-auto rounded-2xl border border-foreground/20 bg-background p-4 shadow-xl sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="min-w-0 text-lg wrap-anywhere sm:text-3xl">
              Notifications
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close notifications"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/10"
            >
              <X aria-hidden size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="mb-2 text-sm text-muted-foreground">
            Recent activity from members. Only you can see this inbox.
          </Dialog.Description>
          {error && (
            <div role="status" className="text-sm text-destructive">
              Notifications are temporarily unavailable.{" "}
              <button
                type="button"
                className="min-h-11 font-bold underline"
                onClick={() => void refresh()}
              >
                Retry
              </button>
            </div>
          )}
          {!inbox && !error && (
            <p role="status" className="py-3 text-sm">
              Loading notifications…
            </p>
          )}
          {inbox && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-foreground/20 pb-1">
                <p className="text-sm text-muted-foreground">
                  {unread ? count + " unread" : "All caught up"}
                </p>
                <button
                  type="button"
                  disabled={busy || !inbox.items.some((n) => !n.read)}
                  className="min-h-11 cursor-pointer text-sm font-bold underline disabled:no-underline disabled:opacity-50"
                  onClick={() =>
                    void mark(
                      inbox.items.filter((n) => !n.read).map((n) => n.id),
                    )
                  }
                >
                  Mark shown read
                </button>
              </div>
              {inbox.items.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">
                  No new activity yet.
                </p>
              ) : (
                <ul className="divide-y divide-foreground/20">
                  {inbox.items.map((n) => (
                    <li
                      key={n.id}
                      className="flex flex-wrap items-center gap-2 py-2 sm:flex-nowrap sm:gap-3"
                    >
                      {!n.read && (
                        <span
                          aria-label="Unread"
                          className="size-2 shrink-0 rounded-full bg-primary"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          href={"/u/" + encodeURIComponent(n.handle)}
                          onClick={() => setOpen(false)}
                          className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline wrap-anywhere"
                        >
                          @{n.handle}
                        </Link>
                        <p className="text-sm">
                          {n.kind === "follow"
                            ? "followed you"
                            : n.kind === "heart"
                              ? "hearted your post"
                              : "replied to your post"}
                        </p>
                        <time
                          dateTime={n.created}
                          className="text-xs text-muted-foreground"
                        >
                          {new Date(n.created).toLocaleDateString()}
                        </time>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void mark([n.id])}
                          aria-label={
                            "Mark notification from " + n.handle + " read"
                          }
                          className="min-h-11 shrink-0 cursor-pointer text-xs font-bold text-muted-foreground underline disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
