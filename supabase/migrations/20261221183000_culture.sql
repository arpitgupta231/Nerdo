-- Only the server imports provider metadata. No catalogue mutation grants to API roles.
create table public.catalog_titles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('movie','tv','artist','album','track')),
  title text not null, overview text not null default '',
  poster text, backdrop text, date text,
  genres text[] not null default '{}', directors text[] not null default '{}',
  "cast" text[] not null default '{}',
  rating_sum double precision not null default 0,
  rating_count integer not null default 0 check(rating_count >= 0),
  average double precision generated always as (rating_sum/nullif(rating_count,0)) stored,
  unique(id,kind)
);
create table public.catalog_identifiers (
  provider text not null, kind text not null, external_id text not null,
  title_id uuid not null,
  primary key(provider,kind,external_id),
  unique(title_id,provider),
  foreign key(title_id,kind) references public.catalog_titles(id,kind) on delete cascade
);
alter table public.catalog_titles enable row level security;
alter table public.catalog_identifiers enable row level security;
revoke all on public.catalog_titles, public.catalog_identifiers from public,anon,authenticated;
grant select on public.catalog_titles to authenticated;
create policy catalog_read on public.catalog_titles for select to authenticated using(true);

-- Sorted locks prevent duplicate identities when different pages import the same titles.
create function private.import_titles(source text, batch jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare r record; target uuid;
begin
 for r in select * from jsonb_to_recordset(batch) as x(
   "externalId" text, kind text, title text, overview text, poster text, backdrop text,
   date text, genres text[], directors text[], "cast" text[]
 ) order by kind,"externalId" loop
   perform pg_advisory_xact_lock(hashtextextended(source||':'||r.kind||':'||r."externalId",0));
   select title_id into target from public.catalog_identifiers
     where provider=source and kind=r.kind and external_id=r."externalId";
   if target is null then
     insert into public.catalog_titles(kind,title,overview,poster,backdrop,date,genres,directors,"cast")
       values(r.kind,r.title,r.overview,r.poster,r.backdrop,r.date,r.genres,r.directors,r."cast")
       returning id into target;
     insert into public.catalog_identifiers values(source,r.kind,r."externalId",target);
   else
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

create table public.library_entries (
 user_id uuid references auth.users on delete cascade,
 title_id uuid references public.catalog_titles on delete cascade,
 rating double precision check(rating between 0.5 and 5 and rating*2=trunc(rating*2)),
 review text check(char_length(review) between 1 and 5000),
 spoiler boolean not null default false,
 favourite boolean not null default false, watchlist boolean not null default false,
 updated_at timestamptz not null default now(), primary key(user_id,title_id)
);
create index library_recent on public.library_entries(user_id,updated_at desc);
create index library_title on public.library_entries(title_id);
create table public.diary (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 title_id uuid not null references public.catalog_titles on delete cascade,
 watched_on date not null, note text not null default '' check(char_length(note)<=1000),
 created_at timestamptz not null default now()
);
create index diary_history on public.diary(user_id,watched_on desc,created_at desc);
create index diary_title on public.diary(title_id);
create table public.collections (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 name text not null check(char_length(btrim(name)) between 1 and 80),
 created_at timestamptz not null default now(), unique(user_id,id)
);
create table public.collection_items (
 user_id uuid not null, collection_id uuid not null,
 title_id uuid references public.catalog_titles on delete cascade,
 created_at timestamptz not null default now(), primary key(collection_id,title_id),
 foreign key(user_id,collection_id) references public.collections(user_id,id) on delete cascade
);
create index items_owner on public.collection_items(user_id,collection_id,created_at desc);
create index items_title on public.collection_items(title_id);
do $$
declare relation text;
begin
 foreach relation in array array['library_entries','diary','collections','collection_items'] loop
   execute format('alter table public.%I enable row level security',relation);
   execute format('revoke all on public.%I from public,anon,authenticated',relation);
   execute format('grant select,insert,delete on public.%I to authenticated',relation);
   execute format('create policy owner_only on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',relation);
 end loop;
end $$;
grant update (rating,review,spoiler,favourite,watchlist,updated_at) on public.library_entries to authenticated;
grant update (name) on public.collections to authenticated;

-- Increment under the title row lock so concurrent ratings cannot lose updates.
create function private.adjust_rating() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.rating is distinct from new.rating then
   update public.catalog_titles set
     rating_sum=rating_sum+coalesce(new.rating,0)-coalesce(old.rating,0),
     rating_count=rating_count+(new.rating is not null)::int-(old.rating is not null)::int
   where id=coalesce(new.title_id,old.title_id);
 end if;
 return null;
end $$;
revoke execute on function private.adjust_rating() from public,anon,authenticated;
create trigger native_ratings after insert or update of rating or delete on public.library_entries
 for each row execute function private.adjust_rating();
