import { asViewer } from "@/lib/database";
import { buildTaste, buildTastePortrait, type Signal } from "./taste";

async function signalsFor(id: string) {
  return asViewer(
    id,
    (db) => db.$queryRaw<(Signal & { title: { id: string; name: string } })[]>`
with history as (
 select title_id,count(*)::int as plays from public.diary where user_id=auth.uid() group by title_id
), preferences as (
 select title_id,rating,favourite from public.library_entries
 where user_id=auth.uid() and (rating is not null or favourite)
)
select jsonb_build_object('id', t.id, 'name', t.title, 'kind', t.kind, 'date', t.date) as title, p.rating, coalesce(p.favourite,false) as favourite, coalesce(h.plays,0) as plays,t.genres,t.directors,
 to_jsonb(t)->'genre_refs' as "genreRefs",to_jsonb(t)->'director_refs' as "directorRefs"
from preferences p full join history h using(title_id)
join public.catalog_titles t on t.id=coalesce(p.title_id,h.title_id) where t.kind in ('movie','tv')`,
  );
}

export async function tasteFor(id: string) {
  return buildTaste(await signalsFor(id));
}

export async function portraitFor(id: string) {
  return buildTastePortrait(await signalsFor(id));
}
