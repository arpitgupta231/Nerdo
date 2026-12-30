-- Member profiles expose only the existing social handle and viewer-visible edges.
-- Keep raw reverse-follow tables protected by their original owner-only RLS.
create function expression.member_profile(who text)
returns table (id uuid, handle text, following boolean, mutual boolean,
  "followerCount" integer, "followingCount" integer)
language sql stable security definer set search_path = '' as $$
  select m.id, m.handle,
    exists(select from expression.follows f where f.owner=auth.uid() and f.target=m.id),
    expression.mutual(m.id),
    (select count(*)::int from expression.follows f
      where f.target=m.id and expression.allowed(f.owner)),
    (select count(*)::int from expression.follows f
      where f.owner=m.id and expression.allowed(f.target))
  from expression.members m
  where m.handle=$1 and expression.allowed(m.id)
$$;

create function expression.member_connections(who uuid, direction text, after_handle text)
returns table (id uuid, handle text, following boolean, mutual boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.handle,
    exists(select from expression.follows mine where mine.owner=auth.uid() and mine.target=m.id),
    expression.mutual(m.id)
  from (
    select f.owner as peer from expression.follows f where $2='followers' and f.target=$1
    union all
    select f.target as peer from expression.follows f where $2='following' and f.owner=$1
  ) edges
  join expression.members m on m.id=edges.peer
  where expression.allowed($1) and expression.allowed(m.id)
    and ($3 is null or m.handle collate "C" > $3 collate "C")
  order by m.handle collate "C"
  limit 21
$$;

revoke execute on function expression.member_profile(text),
  expression.member_connections(uuid,text,text) from public, anon, authenticated;
grant execute on function expression.member_profile(text),
  expression.member_connections(uuid,text,text) to authenticated;
