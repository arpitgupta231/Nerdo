import { notFound } from "next/navigation";
import { z } from "zod";
import { TitleDetails } from "@/components/culture/details";
export const metadata = { title: "Title details" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <TitleDetails id={id} />;
}
