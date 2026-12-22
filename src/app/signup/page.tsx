import { AuthScreen } from "@/components/auth-screen";
export const metadata = { title: "Sign up" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ oauth?: string; returnTo?: string }>;
}) {
  return <AuthScreen returnTo={(await searchParams).returnTo} signup />;
}
