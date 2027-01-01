-- Existing audiences and destinations remain unchanged. A follower is a
-- reader who follows the author, regardless of whether the author follows back.
alter table expression.posts
  drop constraint posts_audience_check,
  add constraint posts_audience_check check (audience in ('private','mutuals','members','followers')),
  add constraint followers_on_feed check (audience <> 'followers' or destination is not distinct from 'feed'),
  drop constraint review_fields,
  add constraint review_fields check (
    case when review_title_id is null then review_rating is null and not review_spoiler
    else destination is not null
      and (title_id is not distinct from review_title_id or music_kind is not distinct from 'album')
      and (review_rating is null or
        (review_rating between 0.5 and 5 and review_rating*2=trunc(review_rating*2)))
    end
  );

alter policy visible on expression.posts using (
  not hidden and expression.allowed(author) and (
    author = auth.uid()
    or (audience = 'followers' and destination = 'feed' and exists (
      select from expression.follows f where f.owner = auth.uid() and f.target = posts.author
    ))
    or ((audience = 'members' or (audience = 'mutuals' and expression.mutual(author)))
      and (destination is null or destination = 'feed' or expression.community_post_visible(id)))
  )
);

create or replace function expression.notification_visible(notification_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.notifications n
    where n.id = $1 and n.recipient = auth.uid() and expression.allowed(n.actor)
      and (
        (n.kind = 'follow' and exists (
          select from expression.follows f where f.owner = n.actor and f.target = n.recipient
        ))
        or (n.kind in ('heart','comment') and exists (
          select from expression.posts p
          where p.id = n.post_id and p.author = n.recipient and not p.hidden
            and (p.audience = 'members' or
              (p.audience = 'followers' and exists (
                select from expression.follows f where f.owner = n.actor and f.target = n.recipient
              )) or (p.audience = 'mutuals' and expression.mutual(n.actor)))
            and (
              p.destination is null or p.destination = 'feed' or exists (
                select from expression.community_joins writer
                join expression.community_joins reader on reader.topic = writer.topic
                where writer.owner = n.recipient and reader.owner = n.actor
                  and writer.topic = p.destination and writer.joined_at < p.created
              )
            )
            and (
              (n.kind = 'heart' and exists (select from expression.hearts h where h.post = p.id and h.author = n.actor))
              or (n.kind = 'comment' and exists (
                select from expression.comments c
                where c.id = n.comment_id and c.post = p.id and c.author = n.actor and not c.hidden
              ))
            )
        ))
      )
  )
$$;

-- The definer trigger bypasses INSERT policies. Check membership explicitly
-- and hold the join until commit, just as we hold the Feed membership.
create or replace function private.sync_review_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  media text;
  store_id text;
  group_id uuid;
  initial_audience text;
  target text := 'feed';
begin
  if new.review is null then
    if tg_op='UPDATE' and old.review is not null then
      delete from expression.posts
        where author=new.user_id and review_title_id=new.title_id;
    end if;
    return null;
  end if;

  if tg_op='UPDATE' and old.review is not null then
    -- Never recreate a withdrawn post, re-share historical private text,
    -- bump the cursor or reset a changed audience on an edit or rating.
    if (new.review,new.rating,new.spoiler) is distinct from (old.review,old.rating,old.spoiler) then
      update expression.posts
        set body=new.review, review_rating=new.rating, review_spoiler=new.spoiler
        where author=new.user_id and review_title_id=new.title_id;
    end if;
    return null;
  end if;

  if new.user_id is distinct from auth.uid() then return null; end if;
  perform 1 from expression.members where id=new.user_id for key share;
  if not found then return null; end if;

  -- The editor supplies the displayed audience for a NEW review only.
  -- Older clients, imports and direct Data API writes cannot disclose text.
  initial_audience := current_setting('nerdo.review_audience', true);
  if initial_audience like 'community:%' then
    target := substr(initial_audience,11);
    perform 1 from expression.community_joins j
      where j.owner=new.user_id and j.topic=target and j.joined_at<clock_timestamp()::timestamptz(3)
      for key share;
    if not found then raise insufficient_privilege; end if;
    initial_audience := 'members';
  end if;
  if initial_audience is null or initial_audience not in ('members','mutuals','private','followers') then
    return null;
  end if;
  select kind into media from public.catalog_titles where id=new.title_id;
  if media not in ('movie','tv','album') then return null; end if;
  if media='album' then
    -- Match the Library's canonical album destination. Never infer an edition
    -- or a group from names, and never send private activity to a provider.
    select case when provider='itunes' then external_id end,
           case when provider='musicbrainz' then external_id::uuid end
      into store_id,group_id
      from public.catalog_identifiers
      where title_id=new.title_id and kind='album' and provider in ('musicbrainz','itunes')
      order by (provider='musicbrainz') desc limit 1;
  end if;
  insert into expression.posts(author,body,audience,destination,review_title_id,
      review_rating,review_spoiler,title_id,music_kind,itunes_id,music_id)
    values(new.user_id,new.review,initial_audience,target,new.title_id,
      new.rating,new.spoiler,
      case when store_id is null and group_id is null then new.title_id end,
      case when store_id is not null or group_id is not null then 'album' end,
      store_id,group_id);
  return null;
end $$;

-- Do not grant UPDATE(destination). Only a visible linked review owned by
-- the caller can move. Check the displayed destination under the row lock.
create function expression.route_review(title uuid, expected text, chosen text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  item expression.posts%rowtype;
  target text := 'feed';
  visibility text := chosen;
begin
  select * into item from expression.posts p where p.author=auth.uid()
    and p.review_title_id=title and not p.hidden for update;
  if not found or expected is distinct from
    (case when item.audience='members' and item.destination<>'feed'
      then 'community:'||item.destination else item.audience end)
  then return false; end if;
  if chosen like 'community:%' then
    target := substr(chosen,11);
    perform 1 from expression.community_joins j where j.owner=auth.uid()
      and j.topic=target and j.joined_at<item.created for key share;
    if not found then return false; end if;
    visibility := 'members';
  elsif chosen in ('mutuals','private') and item.destination <> 'feed' then
    -- A thread narrowed from Profile must retain its community boundary.
    target := item.destination;
  elsif chosen is null or chosen not in ('members','mutuals','private','followers') then
    return false;
  end if;
  update expression.posts set destination=target,audience=visibility where id=item.id;
  return true;
end $$;
revoke all on function expression.route_review(uuid,text,text) from public,anon,authenticated;
grant execute on function expression.route_review(uuid,text,text) to authenticated;
