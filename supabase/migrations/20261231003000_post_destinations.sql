-- Existing posts retain their pre-migration visibility and tag-inferred topic routing.
-- NULL represents legacy rows only. New explicit destinations are separate from media.
alter table expression.posts add column destination text
  check (destination in ('feed', 'movie', 'tv', 'album', 'artist'));
alter table expression.posts alter column destination set default 'feed';
grant insert(destination) on expression.posts to authenticated;

create index destination_feed_order on expression.posts(destination, created desc, id desc)
  where not hidden and audience = 'members';
create index music_posts_lookup on expression.posts(music_kind, music_id, created desc, id desc)
  where music_id is not null and not hidden;

-- Return only a predicate for an already authorized post; never reveal membership
-- lists, join times or post contents. SECURITY DEFINER avoids recursive posts RLS.
-- The author keeps access to their own post even if they leave a topic; other
-- readers lose access immediately when either membership disappears.
create function expression.community_post_visible(post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.posts p
    join expression.community_joins writer on writer.owner = p.author and writer.topic = p.destination
    join expression.community_joins reader on reader.owner = auth.uid() and reader.topic = p.destination
    where p.id = $1 and p.destination in ('movie','tv','album','artist')
      and not p.hidden and writer.joined_at < p.created
      and expression.allowed(p.author)
      and (p.audience = 'members' or (p.audience = 'mutuals' and expression.mutual(p.author)))
  )
$$;
revoke execute on function expression.community_post_visible(uuid) from public, anon, authenticated;
grant execute on function expression.community_post_visible(uuid) to authenticated;

-- RLS, not the timeline query, enforces the destination on every read. Comments,
-- hearts, reporting and related-title queries inherit this post policy.
alter policy visible on expression.posts using (
  not hidden and expression.allowed(author)
  and (
    author = auth.uid()
    or (
      (audience = 'members' or (audience = 'mutuals' and expression.mutual(author)))
      and (destination is null or destination = 'feed' or expression.community_post_visible(id))
    )
  )
);

-- Insert rights remain owner-only and the destination is immutable (no UPDATE
-- grant). Only a joined author may publish a new Members community post.
-- Legacy NULL is forbidden to new authenticated inserts.
alter policy publish on expression.posts with check (
  author = auth.uid() and expression.allowed(author)
  and (title_id is null or exists(select from public.catalog_titles t where t.id=title_id and t.kind in ('movie','tv')))
  and destination is not null
  and (
    destination = 'feed'
    or (
      audience = 'members' and exists (
        select from expression.community_joins j
        where j.owner = author and j.topic = destination and j.joined_at < created
      )
    )
  )
);

-- Community views still list Members posts only. Preserve legacy tag inference
-- for existing rows; explicit feed posts never acquire a topic from media tags.
create or replace function expression.in_community(topic text, post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.posts p
    left join public.catalog_titles t on t.id = p.title_id
    join expression.community_joins author on author.owner = p.author and author.topic = $1
    join expression.community_joins viewer on viewer.owner = auth.uid() and viewer.topic = $1
    where p.id = $2 and p.audience = 'members' and not p.hidden
      and (p.destination = $1 or (p.destination is null and coalesce(t.kind, p.music_kind) = $1))
      and author.joined_at < p.created and expression.allowed(p.author)
  )
$$;
