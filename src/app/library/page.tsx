import { via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { Library } from "@/components/culture/library";

export const metadata = { title: "My library" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["view", "page", "collectionId"]) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  const target = "/library?" + query;
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", target));
  if (!viewer.profile) redirect(via("/onboarding", target));

  return (
    <Library
      view={typeof params.view === "string" ? params.view : "diary"}
      collectionId={
        typeof params.collectionId === "string" ? params.collectionId : ""
      }
      page={Math.max(1, Math.floor(Number(params.page)) || 1)}
    />
  );
}
