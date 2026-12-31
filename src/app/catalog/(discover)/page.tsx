import { Catalogue } from "@/components/culture/catalogue";
import { Attribution } from "@/components/attribution";
export const metadata = { title: "Discover" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const music =
    params.kind === "artist" || params.kind === "release-group"
      ? params.kind
      : null;
  const community = params.kind === "community";
  const people = params.kind === "people";
  const kind = community
    ? "community"
    : people
      ? "people"
      : (music ?? (params.kind === "tv" ? "tv" : "movie"));
  const q =
    typeof params.q === "string"
      ? params.q.trim().slice(0, music ? 100 : 120)
      : "";
  const section = q
    ? "search"
    : params.section === "upcoming" || params.section === "popular"
      ? params.section
      : "trending";
  return (
    <>
      <Catalogue
        kind={kind}
        section={section}
        overview={!params.kind && !q && !params.section && !params.page}
        q={q}
        page={Math.min(500, Math.max(1, Math.floor(Number(params.page)) || 1))}
      />
      {!music && !community && !people && (
        <div className="mt-8">
          <Attribution />
        </div>
      )}
    </>
  );
}
