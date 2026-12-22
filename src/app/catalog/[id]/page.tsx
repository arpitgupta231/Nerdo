import { notFound } from "next/navigation";
import { z } from "zod";
import { TitleDetails } from "@/components/culture/details";
import { lookupTitle } from "@/modules/catalog-store";
export const metadata = { title: "Title details" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Resolve the local ID before sending a successful page shell. Only the
  // details API refreshes provider metadata.
  if (!z.uuid().safeParse(id).success || !(await lookupTitle(id))) notFound();
  return <TitleDetails id={id} />;
}
