"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Heart,
  MessageCircle,
  RefreshCw,
  UserPlus,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatSocialTime } from "@/lib/social-time";
import { memberProfilePath } from "@/modules/people-contract";
import {
  createNotificationRefresh,
  type NotificationSnapshot,
} from "./notification-refresh";

function unreadLabel(unread: number) {
  return unread === 100 ? "99+" : String(unread);
}

export function NotificationBell() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<NotificationSnapshot>({
    inbox: null,
    error: false,
    loading: false,
  });
  const [busy, setBusy] = useState(false);
  const [loader] = useState(() =>
    createNotificationRefresh((patch) =>
      setSnapshot((previous) => ({ ...previous, ...patch })),
    ),
  );
  useEffect(() => {
    const pending = window.setTimeout(() => void loader.refresh(), 0);
    function visible() {
      if (!document.hidden) void loader.refresh();
    }
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(pending);
      loader.cancel();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [path, loader]);

  async function mark(ids: string[]) {
    if (busy || !ids.length) return;
    setBusy(true);
    setSnapshot((previous) => ({ ...previous, error: false }));
    try {
      const response = await fetch("/api/v1/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          loader.cancel();
          setSnapshot({ inbox: null, error: true, loading: false });
          return;
        }
        throw new Error("Unavailable");
      }
      // A pre-write GET might otherwise publish stale unread flags.
      await loader.refresh(true);
    } catch {
      setSnapshot((previous) => ({ ...previous, error: true }));
    } finally {
      setBusy(false);
    }
  }

  const unread = snapshot.inbox?.unread ?? 0;
  const count = unreadLabel(unread);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void loader.refresh();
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
            className="absolute right-0 top-0 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] leading-5 font-bold text-primary-foreground ring-2 ring-background"
          >
            {count}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150" />
        <NotificationPanel
          snapshot={snapshot}
          busy={busy}
          retry={() => void loader.refresh()}
          mark={(ids) => void mark(ids)}
          close={() => setOpen(false)}
        />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const activityIcons = {
  follow: UserPlus,
  heart: Heart,
  comment: MessageCircle,
};

function NotificationLoading() {
  return (
    <div role="status" className="space-y-2">
      <p className="text-sm font-semibold text-muted-foreground">
        Loading notifications…
      </p>
      <div
        aria-hidden="true"
        className="divide-y divide-foreground/15 motion-safe:animate-pulse"
      >
        {["w-2/3", "w-1/2", "w-3/4", "w-2/5"].map((width) => (
          <div key={width} className="flex items-center gap-3 py-4">
            <div className="size-10 shrink-0 rounded-full bg-foreground/10" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className={"h-4 rounded-md bg-foreground/10 " + width} />
              <div className="h-3 w-1/3 rounded-md bg-foreground/10" />
              <div className="h-3 w-16 rounded-md bg-foreground/10" />
            </div>
            <div className="h-4 w-12 shrink-0 rounded-md bg-foreground/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

function NotificationRefreshing() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <span
      role="status"
      className={
        visible
          ? "inline-flex items-center gap-1 text-xs font-semibold"
          : "sr-only"
      }
    >
      <RefreshCw aria-hidden size={14} className="motion-safe:animate-spin" />
      Refreshing notifications…
    </span>
  );
}

export function NotificationPanel({
  snapshot: { inbox, error, loading },
  busy,
  retry,
  mark,
  close,
}: {
  snapshot: NotificationSnapshot;
  busy: boolean;
  retry: () => void;
  mark: (ids: string[]) => void;
  close: () => void;
}) {
  const unread = inbox?.unread ?? 0;
  const count = unreadLabel(unread);
  return (
    <Dialog.Content className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-background pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[70dvh] sm:w-[70vw] sm:max-w-lg sm:-translate-1/2 sm:rounded-2xl sm:border sm:border-foreground/20 sm:p-6 sm:shadow-xl sm:motion-safe:zoom-in-95">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <Dialog.Title className="min-w-0 text-2xl wrap-anywhere sm:text-3xl">
          Notifications
        </Dialog.Title>
        <Dialog.Close
          aria-label="Close notifications"
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/10"
        >
          <X aria-hidden size={20} />
        </Dialog.Close>
      </div>
      <Dialog.Description className="mb-3 shrink-0 text-sm text-muted-foreground">
        Recent activity from members. Only you can see this inbox.
      </Dialog.Description>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2">
        {error && (
          <div
            role="status"
            className="mb-2 rounded-lg bg-destructive/10 px-3 text-sm text-destructive"
          >
            Notifications are temporarily unavailable.{" "}
            <button
              type="button"
              className="min-h-11 font-bold underline"
              onClick={retry}
            >
              Retry
            </button>
          </div>
        )}
        {!inbox && !error && <NotificationLoading />}
        {inbox && (
          <>
            <div className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-foreground/20 bg-background">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <p role="status" className="font-bold">
                  {unread ? count + " unread" : "All caught up"}
                </p>
                {loading && <NotificationRefreshing />}
              </div>
              {inbox.items.some((n) => !n.read) && (
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-11 cursor-pointer text-sm font-bold underline-offset-4 hover:underline disabled:opacity-50"
                  onClick={() =>
                    void mark(
                      inbox.items.filter((n) => !n.read).map((n) => n.id),
                    )
                  }
                >
                  Mark shown read
                </button>
              )}
            </div>
            {inbox.items.length === 0 ? (
              <div className="grid justify-items-center gap-3 py-12 text-center">
                <Bell
                  aria-hidden
                  className="size-12 rounded-full bg-primary/15 p-3"
                />
                <p className="font-display text-xl font-bold">
                  No new activity yet.
                </p>
                <p className="max-w-xs text-sm text-muted-foreground">
                  New followers, hearts and replies will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-foreground/20">
                {inbox.items.map((n) => {
                  const Icon = activityIcons[n.kind];
                  return (
                    <li
                      key={n.id}
                      data-unread={!n.read}
                      className="flex scroll-mt-24 items-center gap-3 px-2 py-3 data-[unread=true]:bg-primary/[.07] sm:gap-4 sm:px-4"
                    >
                      <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-foreground/5">
                        <Icon aria-hidden size={18} />
                        {!n.read && (
                          <span className="absolute top-0 right-0 size-2.5 rounded-full bg-primary">
                            <span className="sr-only">Unread</span>
                          </span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={memberProfilePath(n.handle)}
                          onClick={close}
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
                          {formatSocialTime(n.created)}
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
                          className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-xs font-bold hover:bg-foreground/10 disabled:opacity-50"
                        >
                          <Check size={17} aria-hidden />
                          <span className="max-sm:sr-only">Mark read</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </Dialog.Content>
  );
}
