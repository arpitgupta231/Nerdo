begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) select ('48000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3) n;
insert into public.profiles(id,username,display_name)
  select ('48000000-0000-4000-8000-00000000000'||n)::uuid,'tester'||n,'Test' from generate_series(1,3) n;
insert into expression.members(id,handle) select id,username from public.profiles where username in ('tester1','tester2');
insert into public.catalog_titles(kind,title,genres,directors)
  select 'movie','Hidden title '||n,array['Drama','Drama'],array[case when n<6 then 'Lee' else 'Rare' end]
  from generate_series(1,6) n;
insert into public.library_entries(user_id,title_id,rating,review)
  select '48000000-0000-4000-8000-000000000001',id,4,'Hidden review' from public.catalog_titles where title like 'Hidden title %';
set local role authenticated;
do $$
declare
  a uuid:='48000000-0000-4000-8000-000000000001';
  b uuid:='48000000-0000-4000-8000-000000000002';
  outsider uuid:='48000000-0000-4000-8000-000000000003';
  data jsonb;
begin
  if has_function_privilege('anon','expression.taste_summary(uuid)','execute') then raise exception 'anon'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if expression.taste_summary(a) is not null then raise exception 'private'; end if;
  begin
    insert into expression.taste_shares(owner) values(a);
    raise exception 'forged consent';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  insert into public.diary(user_id,title_id,watched_on,note)
    select a,title_id,current_date,'Hidden note' from public.library_entries;
  data:=expression.taste_summary(a);
  if data is null or (data#>>'{media,0,weight}')::numeric<>7.5 or not (data->>'loyal')::boolean
    or data::text ~ 'Hidden|Rare|title_id|review|rating' or jsonb_array_length(data->'labels')<>2
    then raise exception 'unsafe preview or wrong weight'; end if;
  insert into expression.taste_shares(owner) values(a);
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  if expression.taste_summary(a) is not null then raise exception 'outsider'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  delete from expression.taste_shares where owner=a;
  if found or expression.taste_summary(a) is distinct from data or expression.taste_summary(b) is not null
    or exists(select from public.library_entries) then raise exception 'isolation'; end if;
  insert into expression.blocks(target) values(a);
  if expression.taste_summary(a) is not null then raise exception 'blocked'; end if;
  delete from expression.blocks where target=a;
  perform set_config('request.jwt.claim.sub',a::text,true);
  insert into expression.blocks(target) values(b);
  perform set_config('request.jwt.claim.sub',b::text,true);
  if expression.taste_summary(a) is not null then raise exception 'reverse block'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  delete from expression.blocks where target=b;
  update public.library_entries set rating=2 where title_id=(select title_id from public.library_entries limit 1);
  if expression.taste_summary(a) is not null then raise exception 'sparse'; end if;
  update public.library_entries set rating=4;
  delete from expression.taste_shares where owner=a;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if expression.taste_summary(a) is not null then raise exception 'revoked'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  insert into expression.taste_shares(owner) values(a);
  delete from expression.members where id=a;
  if exists(select from expression.taste_shares) then raise exception 'left feed'; end if;
end $$;
reset role;

-- A second account has a different mix. Exercise album artists, a two-way
-- tie, all three media, and the secondary evidence thresholds.
insert into public.catalog_titles(kind,title,artists,rating_count,rating_sum)
  select case when n<=3 then 'album' when n<=6 then 'tv' else 'movie' end,
    'Other fixture '||n, case when n<=3 then array['Band'] else '{}'::text[] end,
    case when n<=3 then 10 else 0 end, case when n<=3 then 40 else 0 end
  from generate_series(1,9) n;
set local role authenticated;
set local request.jwt.claim.sub='48000000-0000-4000-8000-000000000002';
do $$
declare data jsonb;
begin
  insert into public.library_entries(user_id,title_id,rating)
    select auth.uid(),id,4 from public.catalog_titles where title like 'Other fixture %' and kind<>'movie';
  if expression.taste_summary(auth.uid()) is not null then raise exception 'two-way tie'; end if;
  insert into public.library_entries(user_id,title_id,rating)
    select auth.uid(),id,4 from public.catalog_titles where title like 'Other fixture %' and kind='movie';
  data:=expression.taste_summary(auth.uid());
  if data is null or not (data->>'deep')::boolean or (data->>'curator')::boolean
     or jsonb_array_length(data->'media')<>3 or data#>>'{labels,0,name}' is distinct from 'Band'
     then raise exception 'three-media evidence'; end if;
  update public.library_entries set favourite=true, rating=null;
  data:=expression.taste_summary(auth.uid());
  if data is null or not (data->>'curator')::boolean or (data#>>'{media,0,weight}')::numeric<>6
     then raise exception 'favourite weight'; end if;
end $$;
reset role;
select pass('Taste sharing consent, aggregate limits, repeat logs, blocks and revocation');
select * from finish();
rollback;
