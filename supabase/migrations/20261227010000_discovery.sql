-- Separate, revocable choices. Neither table reads the private Library or Taste.
create table expression.community_joins (
  owner uuid default auth.uid() references expression.members(id) on delete cascade,
  topic text check (topic in ('movie', 'tv', 'album', 'artist')),
  joined_at timestamptz(3) not null default clock_timestamp(),
  primary key (owner, topic)
);

-- Each slot holds one explicitly selected genre. No rows means matching is off.
create table expression.match_genres (
  owner uuid default auth.uid() references expression.members(id) on delete cascade,
  slot smallint check (slot between 1 and 5),
  genre text not null check (genre in (
    'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary',
    'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery',
    'Romance', 'Science Fiction', 'Thriller', 'War', 'Western'
  )),
  primary key (owner, slot),
  unique (genre, owner)
);

alter table expression.community_joins enable row level security;
alter table expression.match_genres enable row level security;
revoke all on expression.community_joins, expression.match_genres from public, anon, authenticated;
grant select, insert(topic), delete on expression.community_joins to authenticated;
grant select, insert(slot, genre), delete on expression.match_genres to authenticated;

create policy my_communities on expression.community_joins to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and expression.allowed(owner));
create policy my_genres on expression.match_genres to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and expression.allowed(owner));

-- Test an actual Members post without exposing a directory of memberships.
-- A pre-join post must not resurface after the writer rejoins.
create function expression.in_community(topic text, post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.posts p
    left join public.catalog_titles t on t.id = p.title_id
    join expression.community_joins author on author.owner = p.author and author.topic = $1
    join expression.community_joins viewer on viewer.owner = auth.uid() and viewer.topic = $1
    where p.id = post_id and p.audience = 'members' and not p.hidden
      and coalesce(t.kind, p.music_kind) = $1 and author.joined_at < p.created
      and expression.allowed(p.author)
  )
$$;

-- Only the intersection leaves the database, never another member's full picks.
create function expression.taste_matches()
returns table (id uuid, handle text, shared text[])
language sql stable security definer set search_path = '' as $$
  select m.id, m.handle, array_agg(mine.genre order by mine.genre collate "C")
  from expression.match_genres mine
  join expression.match_genres other on other.genre = mine.genre and other.owner <> mine.owner
  join expression.members m on m.id = other.owner
  where mine.owner = auth.uid() and expression.allowed(m.id)
  group by m.id, m.handle
  order by count(*) desc, m.handle collate "C"
  limit 20
$$;

revoke execute on function expression.in_community(text, uuid),
  expression.taste_matches() from public, anon, authenticated;
grant execute on function expression.in_community(text, uuid),
  expression.taste_matches() to authenticated;
