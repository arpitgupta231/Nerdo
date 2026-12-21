create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text collate "C" not null unique
    check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null
    check (char_length(display_name) between 1 and 60 and display_name ~ '[^[:space:]]'),
  bio text not null default '' check (char_length(bio) <= 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
-- PostgREST includes the conflict key in its UPDATE list during upserts.
grant select, insert (id, username, display_name, bio),
  update (id, username, display_name, bio) on public.profiles to authenticated;

create policy profiles_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create schema if not exists private;
create function private.touch_profile() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

revoke execute on function private.touch_profile() from public, anon, authenticated;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_profile();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

-- One replaceable object per account. Restrict both sides of moves.
create policy avatars_manage_own on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar')
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar');
