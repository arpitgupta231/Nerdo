import { catalogBack } from "@/lib/return-route";
import { albumDestination } from "@/lib/database";
import { albumSource } from "@/modules/album-contract";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { TitleDetails } from "@/components/culture/details";
import { Attribution } from "@/components/attribution";
import { lookupTitle } from "@/modules/catalog-store";
export const metadata = { title: "Title details" };
export default async function Page({
  params,
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Resolve the local ID before sending a successful page shell. Only the
  // details API refreshes provider metadata.
  if (!z.uuid().safeParse(id).success) notFound();
  if (!(await lookupTitle(id))) {
    const album = albumSource.safeParse(await albumDestination(id)).data;
    if (!album) notFound();
    redirect(
      "/catalog/music/" +
        (album.provider === "itunes" ? "itunes/" : "") +
        "album/" +
        album.id,
    );
  }
  return (
    <>
      <TitleDetails back={catalogBack((await searchParams).from)} id={id} />
      <div className="mt-8 max-sm:mt-10">
        <Attribution />
      </div>
    </>
  );
}
