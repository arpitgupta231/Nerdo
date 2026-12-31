begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id)
  select ('47000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3) n;
insert into public.profiles(id,username,display_name,bio)
  select ('47000000-0000-4000-8000-00000000000'||n)::uuid,'overview'||n,'Shared name','Shared bio'
    from generate_series(1,3) n;
insert into expression.members(id,handle)
  select id,username from public.profiles where username in ('overview1','overview2');
insert into public.catalog_titles(id,kind,title)
  select ('47000000-0000-4000-8000-00000000010'||n)::uuid,
    case when n<=4 then 'movie' else 'album' end,'Overview fixture '||n
  from generate_series(1,8) n;
insert into public.library_entries(user_id,title_id,favourite,review)
  select '47000000-0000-4000-8000-000000000001',id,true,'Private review'
  from public.catalog_titles where title like 'Overview fixture %';

set local role authenticated;
do $$
declare
  owner_id uuid := '47000000-0000-4000-8000-000000000001';
  viewer_id uuid := '47000000-0000-4000-8000-000000000002';
  outsider uuid := '47000000-0000-4000-8000-000000000003';
  data jsonb;
begin
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  if exists(select from expression.member_overview(owner_id)) then raise exception 'Unshared profile disclosed'; end if;
  begin
    insert into expression.profile_shares(owner) values(owner_id);
    raise exception 'Forged sharing consent';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  insert into expression.profile_shares(owner) values(auth.uid());
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  select favourites into data from expression.member_overview(owner_id) where "displayName"='Shared name' and bio='Shared bio';
  if data is null or jsonb_array_length(data)<>6
    or (select count(*) from jsonb_array_elements(data) x where x->>'kind'='movie')<>3
    or (select count(*) from jsonb_array_elements(data) x where x->>'kind'='album')<>3
    or data::text like '%Private review%'
    then raise exception 'Incorrect overview projection'; end if;
  if exists(select from public.profiles where id=owner_id)
    or exists(select from public.library_entries where user_id=owner_id)
    or exists(select from expression.profile_shares where owner=owner_id)
    then raise exception 'Raw private rows exposed'; end if;
  delete from expression.profile_shares where owner=owner_id;
  if not exists(select from expression.member_overview(owner_id)) then raise exception 'Other member revoked consent'; end if;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  if exists(select from expression.member_overview(owner_id)) then raise exception 'Nonmember overview disclosed'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  insert into expression.blocks(target) values(viewer_id);
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  if exists(select from expression.member_overview(owner_id)) then raise exception 'Blocked overview disclosed'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  delete from expression.blocks where target=viewer_id;
  delete from expression.profile_shares where owner=auth.uid();
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  if exists(select from expression.member_overview(owner_id)) then raise exception 'Revoked overview disclosed'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  insert into expression.profile_shares(owner) values(auth.uid());
  delete from expression.members where id=auth.uid();
  if exists(select from expression.profile_shares) then raise exception 'Leaving retains consent'; end if;
end $$;
reset role;
select pass('Opt-in overview is bounded, member-only, block-aware and revocable');
select * from finish();
rollback;
