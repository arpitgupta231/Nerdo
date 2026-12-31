import { body, endpoint, noQuery } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";
import { notificationCommand } from "@/modules/notifications";
import {
  markNotificationsRead,
  readNotifications,
} from "@/modules/notification-repository";

export const GET = endpoint(async (request) => {
  noQuery(request);
  const viewer = await requireMember(request);
  return readNotifications(viewer.id);
});
export const POST = endpoint(async (request) => {
  noQuery(request);
  const viewer = await requireMember(request);
  const { ids } = await body(request, notificationCommand);
  return markNotificationsRead(viewer.id, ids);
});
