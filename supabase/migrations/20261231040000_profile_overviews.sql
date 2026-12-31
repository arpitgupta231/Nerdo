-- Sharing is explicit, revocable and scoped to active members. No existing
-- profile or private library row becomes visible until its owner opts in.
create table expression.profile_shares (
  owner uuid primary key default auth.uid() references expression.members(id) on delete cascade
);
alter table expression.profile_shares enable row level security;
revoke all on expression.profile_shares from public, anon, authenticated;
grant select, insert(owner), delete on expression.profile_shares to authenticated;
create policy own_profile_share on expression.profile_shares to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and expression.allowed(owner));

-- The caller is the verified viewer, not the profile owner. Export only
-- consented name/bio and three catalogue items per category, no library rows.
create function expression.member_overview(who uuid)
returns table ("displayName" text, bio text, favourites jsonb)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.bio, coalesce((
    select jsonb_agg(jsonb_build_object('id', picked.id, 'kind', picked.kind,
      'title', picked.title, 'poster', case when picked.kind='movie' then picked.poster end)
      order by picked.updated_at desc, picked.id desc)
    from (
      (select t.id,t.kind,t.title,t.poster,e.updated_at
       from public.library_entries e join public.catalog_titles t on t.id=e.title_id
       where e.user_id=p.id and e.favourite and t.kind='movie'
       order by e.updated_at desc,t.id desc limit 3)
      union all
      (select t.id,t.kind,t.title,t.poster,e.updated_at
       from public.library_entries e join public.catalog_titles t on t.id=e.title_id
       where e.user_id=p.id and e.favourite and t.kind='album'
       order by e.updated_at desc,t.id desc limit 3)
    ) picked
  ), '[]'::jsonb)
  from public.profiles p
  join expression.profile_shares s on s.owner=p.id
  where p.id=$1 and expression.allowed(p.id)
$$;
revoke execute on function expression.member_overview(uuid) from public, anon, authenticated;
grant execute on function expression.member_overview(uuid) to authenticated;
