import {
  notificationInbox,
  type NotificationInbox,
} from "@/modules/notifications";

export type NotificationSnapshot = {
  inbox: NotificationInbox | null;
  error: boolean;
  loading: boolean;
};

// Coalesce navbar, open and visibility reads. Only marking read requires
// replacement of a potentially stale read. A transient failure never
// discards the last authorized inbox.
export function createNotificationRefresh(
  publish: (patch: Partial<NotificationSnapshot>) => void,
  fetcher: typeof fetch = (...args) => fetch(...args),
) {
  let active: { controller: AbortController; promise: Promise<void> } | null =
    null;
  function cancel() {
    active?.controller.abort();
    active = null;
  }
  function refresh(force = false): Promise<void> {
    if (active && !force) return active.promise;
    cancel();
    const controller = new AbortController();
    const record = { controller, promise: Promise.resolve() };
    active = record;
    publish({ loading: true, error: false });
    const current = () => active === record && !controller.signal.aborted;
    record.promise = Promise.resolve().then(async () => {
      if (!current()) return;
      try {
        const response = await fetcher("/api/v1/notifications", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          if (
            (response.status === 401 || response.status === 403) &&
            current()
          ) {
            publish({ inbox: null, loading: false, error: true });
            return;
          }
          throw new Error("Unavailable");
        }
        const data = notificationInbox.parse((await response.json()).data);
        if (current()) publish({ inbox: data, loading: false, error: false });
      } catch {
        if (current()) publish({ error: true, loading: false });
      } finally {
        if (active === record) active = null;
      }
    });
    return record.promise;
  }
  return { refresh, cancel };
}
