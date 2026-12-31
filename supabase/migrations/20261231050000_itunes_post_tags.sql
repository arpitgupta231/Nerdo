-- Preserve historical UUID tags; distinct exact iTunes identities never become MBIDs.
-- Only references are persisted, not provider names, artwork or preview assets.
alter table expression.posts add column itunes_id text;
alter table expression.posts drop constraint posts_check;
alter table expression.posts add constraint posts_attachment_check check (
  (music_id is null and itunes_id is null and music_kind is null)
  or (
    num_nonnulls(music_id,itunes_id)=1 and title_id is null
    and music_kind is not null and music_kind in ('album','artist')
    and (
      itunes_id is null or case when itunes_id ~ '^[1-9][0-9]{0,15}$'
        then itunes_id::numeric <= 9007199254740991 else false end
    )
  )
);
grant insert(itunes_id) on expression.posts to authenticated;
create index itunes_posts_lookup on expression.posts(music_kind,itunes_id,created desc,id desc)
  where itunes_id is not null and not hidden;
