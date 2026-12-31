-- One-time data operation. Run in a transaction during a quiet window.
-- Never run on normal reads or startup. Replaying after a later manual deletion
-- would undo that choice. The source has no separate first-rating timestamp.
-- Keep the locks and insert in one statement when the CLI runs in autocommit.
do $$
begin
  set local lock_timeout = '5s';
  lock table public.library_entries, public.diary in share row exclusive mode;
  insert into public.diary(user_id,title_id,watched_on,created_at)
  select e.user_id,e.title_id,(e.updated_at at time zone 'UTC')::date,e.updated_at
  from public.library_entries e
  join public.catalog_titles t on t.id=e.title_id
  where t.kind in ('movie','tv','album')
    and (e.rating is not null or e.review is not null)
    and not exists (select from public.diary d
      where d.user_id=e.user_id and d.title_id=e.title_id);
end $$;
