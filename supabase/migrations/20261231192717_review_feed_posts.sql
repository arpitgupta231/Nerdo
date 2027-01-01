-- A review post is a projection of exactly one owner's current Library entry.
-- Ordinary posts (including other posts about the same title) have no such key.
alter table expression.posts
  add column review_title_id uuid,
  add column review_rating double precision,
  add column review_spoiler boolean not null default false,
  add constraint review_source foreign key (author, review_title_id)
    references public.library_entries(user_id, title_id) on delete cascade,
  drop constraint posts_body_check,
  add constraint posts_body_check check (
    body ~ '[^[:space:]]' and
    length(body) <= case when review_title_id is null then 1500 else 5000 end
  ),
  add constraint review_fields check (
    case when review_title_id is null then review_rating is null and not review_spoiler
    else destination is not distinct from 'feed'
      and (title_id is not distinct from review_title_id or music_kind is not distinct from 'album')
      and (review_rating is null or
        (review_rating between 0.5 and 5 and review_rating*2=trunc(review_rating*2)))
    end
  );
create unique index one_review_post on expression.posts(author, review_title_id)
  where review_title_id is not null;

-- Only the trigger may set the link, text, rating and spoiler on a review.
-- In particular, updating or removing a moderated review must also affect
-- a hidden post without making it visible or giving clients UPDATE(body).
create function private.sync_review_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  media text;
  store_id text;
  group_id uuid;
  initial_audience text;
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
  if initial_audience is null or initial_audience not in ('members','mutuals','private') then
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
    values(new.user_id,new.review,initial_audience,'feed',new.title_id,
      new.rating,new.spoiler,
      case when store_id is null and group_id is null then new.title_id end,
      case when store_id is not null or group_id is not null then 'album' end,
      store_id,group_id);
  return null;
end $$;
revoke all on function private.sync_review_post() from public,anon,authenticated;
create trigger sync_review_post after insert or update of review,rating,spoiler
  on public.library_entries for each row execute function private.sync_review_post();
