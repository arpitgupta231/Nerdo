-- Registry metadata is separate from membership and media tags.
-- Existing joins and old explicit destinations keep their original slugs.
create table expression.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$' and slug <> 'feed'),
  title text not null check (length(title) between 1 and 80 and title = btrim(title)),
  description text not null check (length(description) between 1 and 1000),
  rules text[] not null default array['Stay on topic.', 'Respect other members.'],
  media_kind text check (media_kind in ('movie','tv','album','artist')),
  created_at timestamptz(3) not null default clock_timestamp(),
  updated_at timestamptz(3) not null default clock_timestamp(),
  check (cardinality(rules) between 1 and 12 and array_position(rules, null) is null),
  check (updated_at >= created_at)
);

insert into expression.communities (slug,title,description,media_kind) values
  ('movie','Movies','Discuss films, cinema, directors and movie reviews.','movie'),
  ('tv','TV shows','Talk about television, TV series, seasons and memorable episodes.','tv'),
  ('album','Albums','Share records, full-length releases, favourites, music releases and reviews.','album'),
  ('artist','Artists','Discuss musicians, bands, discographies and artists.','artist');

create trigger communities_touch before update on expression.communities
  for each row execute function private.touch_profile();

alter table expression.communities enable row level security;
revoke all on expression.communities from public, anon, authenticated;
grant select on expression.communities to authenticated;
create policy directory_for_profiles on expression.communities for select to authenticated
  using (exists(select from public.profiles p where p.id = (select auth.uid())));

-- Replace the hardcoded checks with foreign keys, retaining slug values and all
-- memberships. FEED and legacy NULL are not registry entries.
alter table expression.community_joins drop constraint community_joins_topic_check;
alter table expression.community_joins add constraint community_joins_registry_fk
  foreign key (topic) references expression.communities(slug) on delete restrict;
create index community_joins_topic_idx on expression.community_joins(topic,owner);

alter table expression.posts drop constraint posts_destination_check;
alter table expression.posts add column community_slug text
  generated always as (case when destination <> 'feed' then destination end) stored;
alter table expression.posts add constraint posts_community_registry_fk
  foreign key (community_slug) references expression.communities(slug) on delete restrict;

-- The same RLS predicate works for every registered community. No membership
-- metadata leaves this security-definer predicate. All pre-existing audience,
-- block, moderation and rejoin rules remain in place.
create or replace function expression.community_post_visible(post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.posts p
    join expression.community_joins writer on writer.owner = p.author and writer.topic = p.community_slug
    join expression.community_joins reader on reader.owner = auth.uid() and reader.topic = p.community_slug
    where p.id = $1 and p.community_slug is not null
      and not p.hidden and writer.joined_at < p.created
      and expression.allowed(p.author)
      and (p.audience = 'members' or (p.audience = 'mutuals' and expression.mutual(p.author)))
  )
$$;

-- Restrict legacy inference to the original four slugs; new topics always use
-- an explicit destination, even if a media kind is configured for their icon.
create or replace function expression.in_community(topic text, post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.posts p
    left join public.catalog_titles t on t.id = p.title_id
    join expression.community_joins author on author.owner = p.author and author.topic = $1
    join expression.community_joins viewer on viewer.owner = auth.uid() and viewer.topic = $1
    where p.id = $2 and p.audience = 'members' and not p.hidden
      and (p.destination = $1 or (p.destination is null and $1 in ('movie','tv','album','artist')
        and coalesce(t.kind,p.music_kind) = $1))
      and author.joined_at < p.created and expression.allowed(p.author)
  )
$$;
