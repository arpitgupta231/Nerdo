import { ProfileEditor } from "@/components/profile-editor";
export const metadata = { title: "Create profile" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ oauth?: string; returnTo?: string }>;
}) {
  return <ProfileEditor returnTo={(await searchParams).returnTo} onboarding />;
}
