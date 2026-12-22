import { asViewer } from "@/lib/database";
import { buildTaste, type Signal } from "./taste";

export async function tasteFor(id: string) {
  const rows = await asViewer(
    id,
    (db) => db.$queryRaw<Signal[]>`
with history as (
 select title_id,count(*)::int as plays from public.diary where user_id=auth.uid() group by title_id
), preferences as (
 select title_id,rating,favourite from public.library_entries
 where user_id=auth.uid() and (rating is not null or favourite)
)
select p.rating, coalesce(p.favourite,false) as favourite, coalesce(h.plays,0) as plays,t.genres,t.directors,
 to_jsonb(t)->'genre_refs' as "genreRefs",to_jsonb(t)->'director_refs' as "directorRefs"
from preferences p full join history h using(title_id)
join public.catalog_titles t on t.id=coalesce(p.title_id,h.title_id)`,
  );
  return buildTaste(rows);
}
