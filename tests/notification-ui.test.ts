import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { NotificationPanel } from "@/components/notification-bell";
import {
  createNotificationRefresh,
  type NotificationSnapshot,
} from "@/components/notification-refresh";
import type { NotificationInbox } from "@/modules/notifications";

vi.mock("radix-ui", () => ({
  Dialog: {
    Content: (props: ComponentProps<"div">) =>
      createElement("div", { ...props, role: "dialog" }),
    Title: (props: ComponentProps<"h2">) => createElement("h2", props),
    Description: (props: ComponentProps<"p">) => createElement("p", props),
    Close: (props: ComponentProps<"button">) => createElement("button", props),
  },
}));

const initial: NotificationSnapshot = {
  inbox: null,
  error: false,
  loading: false,
};
const inbox: NotificationInbox = {
  unread: 1,
  items: [
    {
      id: "10000000-0000-4000-8000-000000000002",
      handle: "example",
      kind: "follow",
      created: "2026-12-31T18:30:00Z",
      read: false,
    },
  ],
};
const empty: NotificationInbox = { unread: 0, items: [] };
const response = (data: NotificationInbox) => Response.json({ data });
const render = (snapshot: NotificationSnapshot, busy = false) =>
  renderToStaticMarkup(
    createElement(NotificationPanel, {
      snapshot,
      busy,
      retry: () => {},
      mark: () => {},
      close: () => {},
    }),
  );
const state = (fetcher: typeof fetch) => {
  let snapshot = initial;
  const publish = vi.fn((patch: Partial<NotificationSnapshot>) => {
    snapshot = { ...snapshot, ...patch };
  });
  return {
    loader: createNotificationRefresh(publish, fetcher),
    get: () => snapshot,
    publish,
  };
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it("opens a full viewport mobile dialog and retains the desktop 70% size", () => {
  const html = render({ ...initial, loading: true });
  for (const token of [
    "fixed inset-0",
    "h-dvh w-full",
    "overflow-hidden",
    "safe-area-inset-top",
    "safe-area-inset-right",
    "safe-area-inset-bottom",
    "safe-area-inset-left",
    "sm:h-[70dvh]",
    "sm:w-[70vw]",
    "sm:-translate-1/2",
    "flex shrink-0",
    "min-h-0 flex-1 overflow-y-auto overscroll-contain",
    'aria-label="Close notifications"',
  ])
    expect(html).toContain(token);
});

it("announces the first-load skeleton instead of rendering fake or empty notifications", () => {
  const html = render({ ...initial, loading: true });
  expect(html).toContain("Loading notifications…");
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain("motion-safe:animate-pulse");
  expect(html).not.toContain("No new activity yet.");
  expect(html).not.toContain("Mark shown read");
});

it("keeps real notifications visible during refresh, including badge count and mark controls", () => {
  const html = render({ inbox, loading: true, error: false });
  expect(html).toContain("1 unread");
  expect(html).toContain("@example");
  expect(html).toContain("1 Jan 2027, 00:00");
  expect(html).not.toContain("00:00 UTC");
  expect(html).toContain("Refreshing notifications…");
  expect(html).toContain("motion-safe:animate-spin");
  expect(html).toContain("Mark shown read");
  expect(html).not.toContain("Loading notifications…");
  expect(html).not.toContain("No new activity yet.");
});

it("retains prior inbox after a transient failure and exposes a retry control", () => {
  const html = render({ inbox, loading: false, error: true });
  expect(html).toContain("@example");
  expect(html).toContain("Notifications are temporarily unavailable.");
  expect(html).toContain("Retry");
  expect(html).not.toContain("Loading notifications…");
  expect(render({ inbox: empty, loading: false, error: false })).toContain(
    "No new activity yet.",
  );
});
it("distinguishes unread activity without relying on colour and hides unavailable actions", () => {
  const html = render({ inbox, error: false, loading: false });
  expect(html).toContain(">Unread</span>");
  expect(html).toContain('aria-label="Mark notification from example read"');
  const read = render({
    inbox: {
      unread: 0,
      items: inbox.items.map((item) => ({ ...item, read: true })),
    },
    error: false,
    loading: false,
  });
  expect(read).toContain("All caught up");
  expect(read).not.toContain("Mark shown read");
  expect(read).not.toContain(">Unread</span>");
});

it("coalesces overlapping opens, navbar refresh and visibility reads", async () => {
  const pending = deferred<Response>();
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockReturnValue(pending.promise);
  const { loader, get } = state(fetcher);
  const first = loader.refresh();
  expect(get()).toEqual({ ...initial, loading: true });
  expect(loader.refresh()).toBe(first);
  await Promise.resolve();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith(
    "/api/v1/notifications",
    expect.objectContaining({
      cache: "no-store",
      signal: expect.any(AbortSignal),
    }),
  );
  pending.resolve(response(inbox));
  await first;
  expect(get()).toEqual({ inbox, error: false, loading: false });
});

it("preserves unread count and list on refresh and a network failure, then recovers", async () => {
  const pending = deferred<Response>();
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(response(inbox))
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(response(empty));
  const { loader, get } = state(fetcher);
  await loader.refresh();
  const second = loader.refresh();
  expect(get()).toEqual({ inbox, error: false, loading: true });
  pending.resolve(new Response(null, { status: 503 }));
  await second;
  expect(get()).toEqual({ inbox, error: true, loading: false });
  const third = loader.refresh();
  expect(get()).toEqual({ inbox, error: false, loading: true });
  await third;
  expect(get()).toEqual({ inbox: empty, error: false, loading: false });
});

it("replaces an in-flight pre-mark read after a write; stale responses cannot overwrite unread state", async () => {
  const stale = deferred<Response>();
  const fresh = deferred<Response>();
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(fresh.promise);
  const { loader, get } = state(fetcher);
  const first = loader.refresh();
  await Promise.resolve();
  const second = loader.refresh(true);
  await Promise.resolve();
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
  fresh.resolve(response(empty));
  await second;
  stale.resolve(response(inbox));
  await first;
  expect(get()).toEqual({ inbox: empty, error: false, loading: false });
});

it("cancels stale navigation reads without publishing to an unmounted bell", async () => {
  const pending = deferred<Response>();
  const fetcher = vi
    .fn<typeof globalThis.fetch>()
    .mockReturnValue(pending.promise);
  const { loader, publish } = state(fetcher);
  const first = loader.refresh();
  await Promise.resolve();
  loader.cancel();
  pending.resolve(response(inbox));
  await first;
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(publish).toHaveBeenCalledTimes(1);
});

it.each([401, 403])(
  "discards previously authorized inbox on HTTP %s",
  async (status) => {
    const fetcher = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(response(inbox))
      .mockResolvedValueOnce(new Response(null, { status }));
    const { loader, get } = state(fetcher);
    await loader.refresh();
    await loader.refresh();
    expect(get()).toEqual({ inbox: null, error: true, loading: false });
  },
);
