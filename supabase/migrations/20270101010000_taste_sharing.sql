-- No row means private. Leaving Feed clears consent, including on rejoin.
create table expression.taste_shares (
  owner uuid primary key default auth.uid() references expression.members(id) on delete cascade
);
alter table expression.taste_shares enable row level security;
revoke all on expression.taste_shares from public, anon, authenticated;
grant select, insert(owner), delete on expression.taste_shares to authenticated;
create policy own_taste_share on expression.taste_shares to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and expression.allowed(owner));

-- Never grant readers access to individual signals. The owner uses the same
-- projection to preview. Check both identity and consent in this snapshot.
create function expression.taste_summary(who uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not expression.allowed(who) or
     (who <> auth.uid() and not exists (
       select from expression.taste_shares where owner=who
     )) then return null; end if;

  return (
    with scored as (
      -- Same signed preference as the private portrait (modules/taste.ts).
      select t.id, t.kind, t.genres, t.directors, t.artists, t.rating_count,
        e.favourite, delta * abs(delta) * case when e.review is null then 1 else 1.25 end
          + case when e.favourite then 2 else 0 end as weight
      from public.library_entries e join public.catalog_titles t on t.id=e.title_id
      cross join lateral (select coalesce(e.rating-3,0) as delta) d
      where e.user_id=who and t.kind in ('movie','tv','album')
        and exists (select from public.diary l where l.user_id=who and l.title_id=t.id)
    ), liked as materialized (
      select * from scored where weight>0
    ), media as (
      select kind, count(*) as titles, sum(weight) as weight from liked
      group by kind having count(*)>=3
    ), eligible as (
      select l.* from liked l join media using(kind)
    ), credits as (
      select distinct l.id, l.weight, a.axis, btrim(c.name) as name
      from eligible l cross join lateral (values
        ('genre',l.genres), ('director',l.directors), ('artist',l.artists)
      ) a(axis, names) cross join lateral unnest(a.names) c(name)
      where btrim(c.name)<>''
    ), divided as (
      select axis, name, round((weight*1000/count(*) over(partition by id,axis))::numeric) as units
      from credits
    ), supported as (
      select axis, name, count(*) as titles, sum(units) as units
      from divided group by axis,name having count(*)>=3
    )
    select jsonb_build_object(
      'media', (select jsonb_agg(to_jsonb(m) order by m.kind) from media m),
      'labels', coalesce((select jsonb_agg(to_jsonb(s)) from supported s),'[]'::jsonb),
      'loyal', exists(select from supported where axis='genre' and titles>=5 and titles*3>=count_liked*2),
      'curator', favourites>=5 and favourites*2>=count_liked,
      'deep', uncommon>=6 and uncommon*3>=count_liked*2 and established>=3
    ) from (
      select count(*) count_liked, count(*) filter(where favourite) favourites,
        count(*) filter(where rating_count<5) uncommon,
        count(*) filter(where rating_count>=10) established from eligible
    ) totals
    where count_liked>=6 and (select count(*)=3 or max(weight)*2>sum(weight) from media)
  );
end $$;
revoke execute on function expression.taste_summary(uuid) from public, anon, authenticated;
grant execute on function expression.taste_summary(uuid) to authenticated;
