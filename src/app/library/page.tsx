import { via } from "@/lib/return-route";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { LockKeyhole } from "lucide-react";
import styles from "./library.module.css";
import { Library } from "@/components/culture/library";

export const metadata = { title: "My library" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["view", "page", "collectionId", "media", "sort"]) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  const target = "/library?" + query;
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", target));
  if (!viewer.profile) redirect(via("/onboarding", target));

  return (
    <div className={styles.library}>
      <p className="mb-3 flex items-center gap-2 max-sm:mb-5 text-sm font-bold wrap-anywhere">
        <LockKeyhole aria-hidden size={15} className="shrink-0" />@
        {viewer.profile.username} · Only you
      </p>
      <Library
        view={typeof params.view === "string" ? params.view : "all"}
        media={query.get("media") ?? ""}
        sort={query.get("sort") ?? ""}
        collectionId={
          typeof params.collectionId === "string" ? params.collectionId : ""
        }
        page={Math.max(1, Math.floor(Number(params.page)) || 1)}
      />
    </div>
  );
}
