begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

set local role anon;
do $$
begin
  perform * from public.profiles;
  raise exception 'anonymous profile read allowed';
exception when insufficient_privilege then null;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$
declare
  other_id constant uuid := '00000000-0000-4000-8000-000000000002';
begin
  if exists (select from public.profiles) then
    raise exception 'profile exists before onboarding';
  end if;
  begin
    insert into public.profiles (id, username, display_name) values (other_id, 'wrong', 'Wrong');
    raise exception 'could onboard another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.profiles (id, username, display_name) values (auth.uid(), 'UPPER', 'Test');
    raise exception 'invalid handle accepted';
  exception when check_violation then null;
  end;
  insert into public.profiles (id, username, display_name) values (auth.uid(), 'one', 'One');
  insert into public.profiles (id, username, display_name, bio)
    values (auth.uid(), 'one', 'One', 'Updated')
    on conflict (id) do update set id = excluded.id, bio = excluded.bio;
  if not exists (select from public.profiles where bio = 'Updated') then
    raise exception 'owner upsert failed';
  end if;
  begin
    update public.profiles set id = other_id;
    raise exception 'ownership transfer allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$
begin
  if exists (select from public.profiles) then
    raise exception 'cross-account read allowed';
  end if;
  update public.profiles set bio = 'Overwrite';
  if found then raise exception 'cross-account update allowed'; end if;
  begin
    insert into public.profiles (id, username, display_name) values (auth.uid(), 'one', 'Two');
    raise exception 'duplicate handle accepted';
  exception when unique_violation then null;
  end;
end;
$$;
reset role;
select pass('profiles enforce ownership, valid unique handles and owner upserts');

set local role authenticated;
do $$
begin
  insert into storage.objects (bucket_id, name) values ('avatars', auth.uid()::text || '/avatar');
  if not exists (select from storage.objects where bucket_id = 'avatars') then
    raise exception 'owner cannot read avatar';
  end if;
  begin
    insert into storage.objects (bucket_id, name)
      values ('avatars', '00000000-0000-4000-8000-000000000001/avatar');
    raise exception 'cross-account upload allowed';
  exception when insufficient_privilege then null;
  end;
end;
$$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$
begin
  if exists (select from storage.objects where bucket_id = 'avatars') then
    raise exception 'cross-account avatar read allowed';
  end if;
end;
$$;
reset role;
select pass('avatars enforce account boundaries');
select * from finish();
rollback;
