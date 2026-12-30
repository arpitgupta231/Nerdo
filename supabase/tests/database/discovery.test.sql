begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

-- All users and dates are isolated fixtures. No timing assumptions about insert order.
insert into auth.users(id)
  select ('41000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1, 5) n;
insert into public.profiles(id, username, display_name)
  select ('41000000-0000-4000-8000-00000000000'||n)::uuid, 'choices'||n, 'Test'
  from generate_series(1, 5) n;
insert into expression.members(id, handle)
  select id, username from public.profiles where username in ('choices1','choices2','choices3','choices4');

do $$
declare
  writer uuid := '41000000-0000-4000-8000-000000000002';
  title uuid;
begin
  insert into public.catalog_titles(kind, title) values ('movie', 'Fixture') returning id into title;
  insert into expression.community_joins(owner, topic, joined_at)
    values (writer, 'movie', '2020-01-01'), (writer, 'album', '2020-01-01');
  insert into expression.posts(id, author, title_id, body, created, audience, hidden, destination)
    select ('42000000-0000-4000-8000-00000000000'||n)::uuid, writer, title, 'Fixture',
      case when n = 2 then date '2019-01-01' else date '2021-01-01' end,
      case n when 3 then 'private' when 4 then 'mutuals' else 'members' end, n = 5, null
    from generate_series(1, 5) n;
  insert into expression.posts(id, author, music_kind, music_id, body, created, audience, destination)
    values ('42000000-0000-4000-8000-000000000006', writer, 'album', gen_random_uuid(), 'Fixture', '2021-01-01', 'members', null);
end $$;

set local role authenticated;
do $$
declare
  viewer uuid := '41000000-0000-4000-8000-000000000001';
  writer uuid := '41000000-0000-4000-8000-000000000002';
  film uuid := '42000000-0000-4000-8000-000000000001';
  album uuid := '42000000-0000-4000-8000-000000000006';
begin
  perform set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000005', true);
  begin
    insert into expression.community_joins(topic) values ('movie');
    raise exception 'Community without Feed opt-in';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', writer::text, true);
  insert into expression.match_genres(slot, genre) values (1, 'Drama'), (2, 'Western');
  perform set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000003', true);
  insert into expression.match_genres(slot, genre) values (1, 'Drama'), (2, 'Comedy'), (3, 'Horror');
  perform set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000004', true);
  insert into expression.match_genres(slot, genre) values (1, 'Comedy');

  perform set_config('request.jwt.claim.sub', viewer::text, true);
  if exists(select from expression.match_genres) or exists(select from expression.taste_matches())
    or exists(select from expression.community_joins) or expression.in_community('movie', film)
  then raise exception 'Participation must be explicit and choices owner-only'; end if;

  insert into expression.community_joins(topic) values ('movie'), ('album');
  if not expression.in_community('movie', film) or not expression.in_community('album', album)
    or expression.in_community('movie', album) or expression.in_community('album', film)
  then raise exception 'Wrong topic routing'; end if;
  for n in 2..5 loop
    if expression.in_community('movie', ('42000000-0000-4000-8000-00000000000'||n)::uuid)
    then raise exception 'Pre-join, private, mutuals or hidden post included'; end if;
  end loop;

  insert into expression.match_genres(slot, genre) values (1, 'Drama'), (2, 'Comedy');
  if array(select handle from expression.taste_matches()) <> array['choices3','choices2','choices4']
    or (select shared from expression.taste_matches() where handle = 'choices3') <> array['Comedy','Drama']
  then raise exception 'Match ordering, self-exclusion or shared-only disclosure'; end if;
  delete from expression.match_genres;
  if exists(select from expression.taste_matches()) then raise exception 'Withdrawal'; end if;

  perform set_config('request.jwt.claim.sub', writer::text, true);
  if exists(select from expression.taste_matches() where id = viewer)
  then raise exception 'Withdrawn member still listed'; end if;
  delete from expression.community_joins where topic = 'movie';
  insert into expression.community_joins(topic) values ('movie');
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  if expression.in_community('movie', film) then raise exception 'Old post resurfaced after rejoin'; end if;
  insert into expression.match_genres(slot, genre) values (1, 'Drama');
  insert into expression.blocks(target) values (writer);
  if exists(select from expression.taste_matches() where id = writer) or expression.in_community('album', album)
  then raise exception 'Blocked writer appeared'; end if;
  delete from expression.members where id = viewer;
  if exists(select from expression.match_genres) or exists(select from expression.community_joins)
  then raise exception 'Leaving Feed must remove choices'; end if;
end $$;
reset role;
select pass('Discovery participation, visibility, match ordering, consent and withdrawal');
select * from finish();
rollback;
