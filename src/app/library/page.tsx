import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { Library } from "@/components/culture/library";

export const metadata = { title: "My library" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (!viewer.profile) redirect("/onboarding");
  const params = await searchParams;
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
