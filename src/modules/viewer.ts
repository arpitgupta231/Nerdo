import { connection } from "next/server";
import { ApiError } from "@/lib/api/http";
import { configuration, identity } from "@/lib/supabase/client";
import { findProfile, saveProfile, type Profile } from "./profile-repository";
import type { ProfileInput } from "./validation";
export type { Profile };
export type Viewer = {
  id: string;
  email: string | null;
  profile: Profile | null;
};

export async function requireViewer(request?: Request): Promise<Viewer> {
  const { user } = await identity(request);
  return {
    id: user.id,
    email: user.email ?? null,
    profile: await findProfile(user.id),
  };
}

export async function requireMember(
  request?: Request,
): Promise<Viewer & { profile: Profile }> {
  const viewer = await requireViewer(request);
  if (!viewer.profile)
    throw new ApiError(
      403,
      "onboarding_required",
      "Complete your profile first.",
    );
  return { ...viewer, profile: viewer.profile };
}

export async function getViewer(): Promise<Viewer | null> {
  await connection();
  if (!configuration()) return null;
  try {
    return await requireViewer();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function updateProfile(request: Request, input: ProfileInput) {
  const { user } = await identity(request);
  return saveProfile(user.id, input);
}
