import { AuthScreen } from "@/components/auth-screen";
export const metadata = { title: "Log in" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ oauth?: string }>;
}) {
  return <AuthScreen oauthFailed={(await searchParams).oauth === "failed"} />;
}
