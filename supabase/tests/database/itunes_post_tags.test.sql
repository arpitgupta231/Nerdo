begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) select ('57000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,2) n;
insert into public.profiles(id,username,display_name,bio) select ('57000000-0000-4000-8000-00000000000'||n)::uuid,'itunestag'||n,'Fixture','' from generate_series(1,2) n;
insert into expression.members(id,handle) select id,username from public.profiles where username in ('itunestag1','itunestag2');
set local role authenticated;
do $$
declare
  owner_id uuid := '57000000-0000-4000-8000-000000000001';
  viewer_id uuid := '57000000-0000-4000-8000-000000000002';
  legacy uuid := '57000000-0000-4000-8000-000000000003';
  invalid text;
begin
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  insert into expression.posts(body,audience,destination,music_kind,itunes_id) values
    ('Apple album','members','feed','album','42'),
    ('Apple artist','members','feed','artist','42'),
    ('Private album','private','feed','album','42');
  insert into expression.posts(body,audience,destination,music_kind,music_id) values ('Legacy album','members','feed','album',legacy);
  foreach invalid in array array['01','abc','0','-1','9007199254740992'] loop
    begin
      insert into expression.posts(body,audience,music_kind,itunes_id) values('Invalid','private','album',invalid);
      raise exception 'Invalid iTunes reference accepted';
    exception when check_violation then null; end;
  end loop;
  begin
    insert into expression.posts(body,audience,music_kind,itunes_id,music_id) values('Invalid','private','album','42',legacy);
    raise exception 'Mixed references accepted';
  exception when check_violation then null; end;
  begin
    insert into expression.posts(body,audience,itunes_id) values('Invalid','private','42');
    raise exception 'Missing media kind accepted';
  exception when check_violation then null; end;
  begin
    update expression.posts set itunes_id='43' where body='Apple album';
    raise exception 'Post tag mutated by member';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  if (select count(*) from expression.posts where itunes_id='42' and music_kind='album')<>1 then raise exception 'Incorrect album scope or private post leak'; end if;
  if (select count(*) from expression.posts where itunes_id='42' and music_kind='artist')<>1 then raise exception 'Incorrect artist scope'; end if;
  if (select count(*) from expression.posts where music_id=legacy and itunes_id is null)<>1 then raise exception 'Legacy tag lost'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  insert into expression.blocks(target) values(viewer_id);
  perform set_config('request.jwt.claim.sub',viewer_id::text,true);
  if exists(select from expression.posts where itunes_id='42') then raise exception 'Blocked post exposed'; end if;
end $$;
reset role;
select pass('Native iTunes tag IDs remain exact, exclusive and RLS-protected');
select * from finish();
rollback;
