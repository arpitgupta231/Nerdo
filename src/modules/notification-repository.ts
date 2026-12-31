import { asViewer } from "@/lib/database";
import type { NotificationInbox } from "./notifications";

export function readNotifications(id: string): Promise<NotificationInbox> {
  return asViewer(id, async (db) => {
    const items = await db.$queryRaw<NotificationInbox["items"]>`
      select n.id, m.handle, n.kind, n.read,
        to_char(n.created at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') created
      from expression.notifications n join expression.members m on m.id = n.actor
      where n.recipient = auth.uid() order by n.read, n.created desc, n.id desc limit 25`;
    const [count] = await db.$queryRaw<{ unread: number }[]>`
      select count(*)::int unread from (
        select id from expression.notifications where recipient = auth.uid() and not read
        order by created desc, id desc limit 100
      ) visible`;
    return { items, unread: count.unread };
  });
}

export function markNotificationsRead(id: string, ids: string[]) {
  return asViewer(id, async (db) => {
    await db.$executeRaw`
      update expression.notifications set read = true
      where not read and id in (
        select value::uuid from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)
      )`;
    return { ok: true as const };
  });
}
