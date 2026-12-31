import { asViewer } from "@/lib/database";
import { buildTaste, buildTastePortrait, type Signal } from "./taste";

async function signalsFor(id: string) {
  return asViewer(
    id,
    (db) => db.$queryRaw<(Signal & { title: { id: string; name: string } })[]>`
with history as (
 select title_id,count(*)::int as plays from public.diary where user_id=auth.uid() group by title_id
), preferences as (
 select title_id,rating,favourite,review is not null as reviewed from public.library_entries
 where user_id=auth.uid() and (rating is not null or favourite or review is not null)
)
select jsonb_build_object('id', t.id, 'name', t.title, 'kind', t.kind, 'date', t.date) as title,
 p.rating, coalesce(p.favourite,false) as favourite, coalesce(p.reviewed,false) as reviewed,
 coalesce(h.plays,0) as plays,
 t.genres,t.directors,meta->'genre_refs' as "genreRefs",meta->'director_refs' as "directorRefs",
 meta->'artists' as artists,meta->>'original_language' as language
from preferences p full join history h using(title_id)
join public.catalog_titles t on t.id=coalesce(p.title_id,h.title_id)
cross join lateral (select to_jsonb(t) as meta offset 0) metadata
where t.kind in ('movie','tv','album')`,
  );
}

export async function tasteFor(id: string) {
  return buildTaste(await signalsFor(id));
}

export async function portraitFor(id: string) {
  return buildTastePortrait(await signalsFor(id));
}
