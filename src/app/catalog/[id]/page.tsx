import { catalogBack } from "@/lib/return-route";
import { notFound } from "next/navigation";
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
  if (!z.uuid().safeParse(id).success || !(await lookupTitle(id))) notFound();
  return (
    <>
      <TitleDetails back={catalogBack((await searchParams).from)} id={id} />
      <div className="mt-8">
        <Attribution />
      </div>
    </>
  );
}
