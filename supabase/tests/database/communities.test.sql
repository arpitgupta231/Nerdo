begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

insert into auth.users(id)
  select ('51000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4) n;
insert into public.profiles(id,username,display_name)
  select ('51000000-0000-4000-8000-00000000000'||n)::uuid, 'registry'||n, 'Fixture'
  from generate_series(1,3) n;
insert into expression.members(id,handle)
 select id,username from public.profiles where username in ('registry1','registry2');
insert into expression.communities(slug,title,description,rules)
 values ('indie-cinema','Indie cinema','Independent films',array['Discuss independent films.']);
insert into expression.community_joins(owner,topic,joined_at)
 values ('51000000-0000-4000-8000-000000000001','indie-cinema','2020-01-01');

do $$ begin
  if (select count(*) from expression.communities where slug in ('movie','tv','album','artist')) <> 4
  then raise exception 'Legacy registry missing'; end if;
  if has_table_privilege('anon','expression.communities','SELECT')
     or has_table_privilege('authenticated','expression.communities','INSERT')
     or has_table_privilege('authenticated','expression.communities','UPDATE')
     or has_table_privilege('authenticated','expression.communities','DELETE')
  then raise exception 'Registry metadata privilege widened'; end if;
end $$;

set local role authenticated;
do $$
declare
  writer uuid := '51000000-0000-4000-8000-000000000001';
  viewer uuid := '51000000-0000-4000-8000-000000000002';
  posted uuid;
begin
  perform set_config('request.jwt.claim.sub','51000000-0000-4000-8000-000000000004',true);
  if exists (select from expression.communities) then raise exception 'Incomplete profiles can read registry'; end if;
  perform set_config('request.jwt.claim.sub','51000000-0000-4000-8000-000000000003',true);
  if not exists (select from expression.communities where slug='indie-cinema')
  then raise exception 'Profile cannot discover topic before joining Feed'; end if;
  begin
    insert into expression.community_joins(topic) values ('indie-cinema');
    raise exception 'Silent community enrollment';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub',writer::text,true);
  begin
    insert into expression.community_joins(topic) values ('missing-slug');
    raise exception 'Unknown slug accepted';
  exception when foreign_key_violation then null; end;
  insert into expression.posts(body,audience,destination)
    values ('Dynamic community post','members','indie-cinema') returning id into posted;
  if not expression.in_community('indie-cinema',posted)
  then raise exception 'Explicit dynamic destination missing for author'; end if;

  perform set_config('request.jwt.claim.sub',viewer::text,true);
  if exists(select from expression.community_joins) or exists(select from expression.posts where id=posted)
    or expression.in_community('indie-cinema',posted)
  then raise exception 'Unjoined user can see membership or post'; end if;
  begin
    insert into expression.posts(body,audience,destination)
      values ('Not joined','members','indie-cinema');
    raise exception 'Unjoined viewer published';
  exception when insufficient_privilege then null; end;
  insert into expression.community_joins(topic) values ('indie-cinema');
  if not exists(select from expression.posts where id=posted)
    or not expression.in_community('indie-cinema',posted)
    or expression.in_community('movie',posted)
  then raise exception 'Joined reader cannot read exact dynamic topic'; end if;
  insert into expression.comments(post,body) values (posted,'Reply');
  insert into expression.hearts(post) values (posted);
  delete from expression.community_joins where topic='indie-cinema';
  if exists(select from expression.posts where id=posted)
     or exists(select from expression.comments where post=posted)
     or exists(select from expression.hearts where post=posted)
  then raise exception 'Leaving reader retains access'; end if;

  perform set_config('request.jwt.claim.sub',writer::text,true);
  delete from expression.community_joins where topic='indie-cinema';
  if not exists(select from expression.posts where id=posted)
  then raise exception 'Author lost own post on leave'; end if;
  -- Force the original timestamp to remain strictly before the renewed join.
  perform pg_sleep(0.01);
  insert into expression.community_joins(topic) values ('indie-cinema');
  perform set_config('request.jwt.claim.sub',viewer::text,true);
  insert into expression.community_joins(topic) values ('indie-cinema');
  if exists(select from expression.posts where id=posted) or expression.in_community('indie-cinema',posted)
  then raise exception 'Writer rejoin resurfaced prior post'; end if;
end $$;
reset role;
select pass('Registry, dynamic destinations, consent, RLS, and legacy preservation');
select * from finish();
rollback;
