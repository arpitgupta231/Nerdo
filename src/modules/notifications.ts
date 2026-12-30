import { z } from "zod";

export const notificationCommand = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(25),
});
export const notificationInbox = z.object({
  unread: z.number().int().min(0).max(100),
  items: z
    .array(
      z.object({
        id: z.uuid(),
        handle: z.string(),
        kind: z.enum(["follow", "heart", "comment"]),
        created: z.iso.datetime(),
        read: z.boolean(),
      }),
    )
    .max(25),
});
export type NotificationInbox = z.infer<typeof notificationInbox>;
