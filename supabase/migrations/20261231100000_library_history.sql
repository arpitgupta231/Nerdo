-- Forward migration. Apply only after review, before the separate data backfill.
alter table public.catalog_titles
  add column original_language text check (original_language ~ '^[a-z]{2,3}$'),
  add column artists text[] not null default '{}';

create index diary_owner_title on public.diary(user_id,title_id);
create index library_favourites on public.library_entries(user_id,updated_at desc,title_id desc)
  where favourite;

-- This also covers writes through the authenticated data API. The unique
-- library row serializes automatic logging. Explicit diary inserts stay repeatable.
create function private.log_library_activity() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (new.rating is not null and (tg_op='INSERT' or new.rating is distinct from old.rating))
     or (new.review is not null and (tg_op='INSERT' or new.review is distinct from old.review)) then
    insert into public.diary(user_id,title_id,watched_on)
      select new.user_id,new.title_id,(now() at time zone 'UTC')::date
      where not exists (select from public.diary d
        where d.user_id=new.user_id and d.title_id=new.title_id);
  end if;
  return null;
end $$;
revoke execute on function private.log_library_activity() from public,anon,authenticated;
create trigger log_library_activity after insert or update of rating,review
  on public.library_entries for each row execute function private.log_library_activity();

-- Only superseded versions are stored here. The current text lives exclusively
-- on library_entries. Deleting it also deletes all prior versions.
create table public.review_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title_id uuid not null,
  review text not null,
  spoiler boolean not null,
  replaced_at timestamptz not null default statement_timestamp(),
  foreign key(user_id,title_id) references public.library_entries on delete cascade
);
create index review_history on public.review_revisions(user_id,title_id,replaced_at desc,id desc);
alter table public.review_revisions enable row level security;
revoke all on public.review_revisions from public,anon,authenticated;
grant select on public.review_revisions to authenticated;
create policy read_own_revisions on public.review_revisions for select to authenticated
  using (user_id=(select auth.uid()) and exists(select from public.profiles where id=(select auth.uid())));

-- Only a successful RLS-checked update can supply OLD here. API roles cannot
-- directly write history, forge a timestamp, or read another owner's versions.
create function private.record_review_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.review is null then
    delete from public.review_revisions where user_id=old.user_id and title_id=old.title_id;
  elsif old.review is not null and new.review is distinct from old.review then
    insert into public.review_revisions(user_id,title_id,review,spoiler)
      values(old.user_id,old.title_id,old.review,old.spoiler);
  end if;
  return null;
end $$;
revoke execute on function private.record_review_revision() from public,anon,authenticated;
create trigger review_revision after update of review on public.library_entries
  for each row when (old.review is distinct from new.review)
  execute function private.record_review_revision();

-- Sorted locks prevent duplicate identities when different pages import the same titles.
create or replace function private.import_titles(source text, batch jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare r record; target uuid;
begin
 for r in select * from jsonb_to_recordset(batch) as x(
   "externalId" text, kind text, title text, overview text, poster text, backdrop text,
   date text, genres text[], directors text[], "cast" text[], "genreRefs" jsonb, "directorRefs" jsonb,
   "originalLanguage" text, artists text[]
 ) order by kind,"externalId" loop
   perform pg_advisory_xact_lock(hashtextextended(source||':'||r.kind||':'||r."externalId",0));
   select title_id into target from public.catalog_identifiers
     where provider=source and kind=r.kind and external_id=r."externalId";
   if target is null then
     insert into public.catalog_titles(kind,title,overview,poster,backdrop,date,genres,directors,"cast",genre_refs,director_refs,original_language,artists)
       values(r.kind,r.title,r.overview,r.poster,r.backdrop,r.date,r.genres,r.directors,r."cast",
         coalesce(r."genreRefs",'[]'),coalesce(r."directorRefs",'[]'),r."originalLanguage",coalesce(r.artists,'{}'))
       returning id into target;
     insert into public.catalog_identifiers values(source,r.kind,r."externalId",target);
   else
     update public.catalog_titles t set original_language=r."originalLanguage"
       where id=target and r."originalLanguage" is not null
         and t.original_language is distinct from r."originalLanguage";
     if r.kind='album' then
       -- Enrich only verified exact editions. Never erase existing credits or
       -- let a sparse response overwrite a known name with a placeholder.
       update public.catalog_titles t set
         artists=case when cardinality(r.artists)>0 then r.artists else t.artists end,
         genres=case when cardinality(r.genres)>0 then r.genres else t.genres end,
         date=coalesce(r.date,t.date),
         title=case when t.title='Album edition '||r."externalId" then r.title else t.title end
       where id=target and (cardinality(r.artists)>0 or cardinality(r.genres)>0
         or r.date is not null or t.title='Album edition '||r."externalId");
       continue;
     end if;
     -- Sparse list responses must never erase detailed identities.
     update public.catalog_titles t set genre_refs=r."genreRefs"
       where id=target and jsonb_array_length(r."genreRefs")>0 and genre_refs<>r."genreRefs";
     update public.catalog_titles t set director_refs=r."directorRefs"
       where id=target and jsonb_array_length(r."directorRefs")>0 and director_refs<>r."directorRefs";
     update public.catalog_titles t set title=r.title,overview=r.overview,poster=r.poster,
       backdrop=r.backdrop,date=r.date,genres=r.genres,directors=r.directors,"cast"=r."cast"
       where t.id=target and (cardinality(r."cast")>0 or cardinality(r.directors)>0 or
         (cardinality(t."cast")=0 and cardinality(t.directors)=0))
       and (t.title,t.overview,t.poster,t.backdrop,t.date,t.genres,t.directors,t."cast")
         is distinct from (r.title,r.overview,r.poster,r.backdrop,r.date,r.genres,r.directors,r."cast");
   end if;
 end loop;
end $$;
revoke execute on function private.import_titles(text,jsonb) from public,anon,authenticated;
