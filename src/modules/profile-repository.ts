import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/http";
import type { ProfileInput } from "./validation";

const fields = "id,username,display_name,bio";
export type Profile = ProfileInput & { id: string };

export async function findProfile(
  db: SupabaseClient,
  id: string,
): Promise<Profile | null> {
  const { data, error } = await db
    .from("profiles")
    .select(fields)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveProfile(
  db: SupabaseClient,
  id: string,
  input: ProfileInput,
): Promise<Profile> {
  const { data, error } = await db
    .from("profiles")
    .upsert({ ...input, id }, { onConflict: "id" })
    .select(fields)
    .single();
  if (error?.code === "23505")
    throw new ApiError(409, "username_taken", "That username is taken.");
  if (error?.code === "42501")
    throw new ApiError(403, "forbidden", "Profile change refused.");
  if (error) throw error;
  return data;
}
