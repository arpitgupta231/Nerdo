import { Catalogue } from "@/components/culture/catalogue";
export const metadata = { title: "Discover" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const section = q
    ? "search"
    : params.section === "upcoming" || params.section === "popular"
      ? params.section
      : "trending";
  return (
    <Catalogue
      kind={params.kind === "tv" ? "tv" : "movie"}
      section={section}
      q={q}
      page={Math.min(500, Math.max(1, Math.floor(Number(params.page)) || 1))}
    />
  );
}
