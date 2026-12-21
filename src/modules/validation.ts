import { z } from "zod";

export const credentials = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
});
export const registration = credentials.extend({
  password: z
    .string()
    .min(8)
    .refine((value) => new TextEncoder().encode(value).length <= 72),
});

export const profileInput = z.strictObject({
  username: z.string().regex(/^[a-z0-9_]{3,24}$/),
  display_name: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .refine((value) => !value.includes("\0")),
  bio: z
    .string()
    .trim()
    .max(240)
    .refine((value) => !value.includes("\0")),
});
export type ProfileInput = z.infer<typeof profileInput>;
