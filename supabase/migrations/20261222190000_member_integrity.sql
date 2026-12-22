-- Applied in addition to owner_only. No privilege changes to hosted logins.
do $$
declare relation text;
begin
 foreach relation in array array['library_entries','diary','collections','collection_items'] loop
   execute format('create policy onboarded on public.%I as restrictive for all to authenticated
     using (exists(select 1 from public.profiles where id=(select auth.uid())))
     with check (exists(select 1 from public.profiles where id=(select auth.uid())))',relation);
   execute format('revoke insert on public.%I from authenticated',relation);
 end loop;
end $$;
revoke update(updated_at) on public.library_entries from authenticated;
grant insert(user_id,title_id,rating,review,spoiler,favourite,watchlist) on public.library_entries to authenticated;
grant insert(user_id,title_id,watched_on,note) on public.diary to authenticated;
grant insert(user_id,name) on public.collections to authenticated;
grant insert(user_id,collection_id,title_id) on public.collection_items to authenticated;
create trigger library_touch before update on public.library_entries
 for each row execute function private.touch_profile();

-- Existing half-step and length checks remain. Check new writes without rewriting old rows.
alter table public.library_entries add constraint meaningful_review
 check ((review is null or review ~ '[^[:space:]]') and (not spoiler or review is not null)) not valid;
alter table public.collections add constraint meaningful_name
 check (name ~ '[^[:space:]]' and char_length(name)<=80) not valid;
alter table public.diary add constraint watch_date_range
 check (watched_on between date '0001-01-01' and date '9999-12-31') not valid;
create function private.check_watch_date() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.watched_on > (statement_timestamp() at time zone 'UTC')::date + 1 then
   raise exception 'Invalid diary date' using errcode='23514';
 end if;
 return new;
end $$;
revoke execute on function private.check_watch_date() from public,anon,authenticated;
create trigger diary_date before insert or update of watched_on on public.diary
 for each row execute function private.check_watch_date();

alter table public.catalog_titles
 add column genre_refs jsonb not null default '[]' check(jsonb_typeof(genre_refs)='array'),
 add column director_refs jsonb not null default '[]' check(jsonb_typeof(director_refs)='array');

-- Sorted locks prevent duplicate identities when different pages import the same titles.
create or replace function private.import_titles(source text, batch jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare r record; target uuid;
begin
 for r in select * from jsonb_to_recordset(batch) as x(
   "externalId" text, kind text, title text, overview text, poster text, backdrop text,
   date text, genres text[], directors text[], "cast" text[], "genreRefs" jsonb, "directorRefs" jsonb
 ) order by kind,"externalId" loop
   perform pg_advisory_xact_lock(hashtextextended(source||':'||r.kind||':'||r."externalId",0));
   select title_id into target from public.catalog_identifiers
     where provider=source and kind=r.kind and external_id=r."externalId";
   if target is null then
     insert into public.catalog_titles(kind,title,overview,poster,backdrop,date,genres,directors,"cast",genre_refs,director_refs)
       values(r.kind,r.title,r.overview,r.poster,r.backdrop,r.date,r.genres,r.directors,r."cast",
         coalesce(r."genreRefs",'[]'),coalesce(r."directorRefs",'[]'))
       returning id into target;
     insert into public.catalog_identifiers values(source,r.kind,r."externalId",target);
   else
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
