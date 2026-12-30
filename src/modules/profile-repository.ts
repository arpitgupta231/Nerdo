import { asViewer } from "@/lib/database";
import type { ProfileInput } from "./validation";

const select = {
  id: true,
  username: true,
  display_name: true,
  bio: true,
} as const;
export type Profile = ProfileInput & { id: string };
export function findProfile(id: string): Promise<Profile | null> {
  return asViewer(id, (db) => db.profile.findUnique({ where: { id }, select }));
}
export function saveProfile(id: string, input: ProfileInput): Promise<Profile> {
  return asViewer(
    id,
    (db) =>
      db.profile.upsert({
        where: { id },
        create: { ...input, id },
        update: input,
        select,
      }),
    "save-profile",
  );
}
