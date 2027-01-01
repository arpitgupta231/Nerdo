-- The private Diary link is writable only by the owner-scoped function below.
-- No historical log or review is inferred to be a repeat.
alter table public.library_entries add column review_repeat_id uuid
  references public.diary(id) on delete set null;
create index review_repeat_log on public.library_entries(review_repeat_id)
  where review_repeat_id is not null;
alter table expression.posts add column review_repeat boolean not null default false
  check (not review_repeat or review_title_id is not null);

create function private.sync_review_repeat() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.review is null then
    new.review_repeat_id := null;
  end if;
  if old.review_repeat_id is distinct from new.review_repeat_id then
    update expression.posts set review_repeat=(new.review_repeat_id is not null)
      where author=new.user_id and review_title_id=new.title_id;
  end if;
  return new;
end $$;
revoke all on function private.sync_review_repeat() from public,anon,authenticated;
create trigger sync_review_repeat before update of review,review_repeat_id
  on public.library_entries for each row execute function private.sync_review_repeat();

-- The Library row serializes retries with edits and deletion. Removing the
-- label leaves the intentional Diary entry intact. Deleting that entry clears
-- the label via the FK, including on hidden posts.
create function expression.set_review_repeat(title uuid, watched date, prior uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  owner_id uuid := auth.uid();
  linked uuid;
begin
  if not exists(select from public.profiles where id=owner_id) then return false; end if;
  select review_repeat_id into linked from public.library_entries
    where user_id=owner_id and title_id=title and review is not null for update;
  if not found then return false; end if;
  if (linked is null) = (watched is null) then return true; end if;
  if watched is not null then
    if watched not between date '0001-01-01' and (now() at time zone 'UTC')::date+1
      then return false; end if;
    -- Recheck the same prior log observed before the initial-activity trigger.
    perform from public.diary where id=prior and user_id=owner_id and title_id=title for key share;
    if not found then return false; end if;
    insert into public.diary(user_id,title_id,watched_on)
      values(owner_id,title,watched) returning id into linked;
  else
    linked := null;
  end if;
  update public.library_entries set review_repeat_id=linked
    where user_id=owner_id and title_id=title;
  return true;
end $$;
revoke all on function expression.set_review_repeat(uuid,date,uuid) from public,anon,authenticated;
grant execute on function expression.set_review_repeat(uuid,date,uuid) to authenticated;
