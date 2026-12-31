begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) select ('78000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into public.profiles(id,username,display_name)
  select ('78000000-0000-4000-8000-00000000000'||n)::uuid,'reviewer_'||n,'Reviewer' from generate_series(1,3)n;
insert into expression.members(id,handle) select id,username from public.profiles
  where username in ('reviewer_1','reviewer_2');
insert into public.catalog_titles(id,kind,title) values
  ('79000000-0000-4000-8000-000000000001','movie','Film'),
  ('79000000-0000-4000-8000-000000000002','tv','Show'),
  ('79000000-0000-4000-8000-000000000003','album','Edition'),
  ('79000000-0000-4000-8000-000000000004','album','Group'),
  ('79000000-0000-4000-8000-000000000005','artist','Artist');
insert into public.catalog_identifiers values
  ('itunes','album','456','79000000-0000-4000-8000-000000000003'),
  ('itunes','album','789','79000000-0000-4000-8000-000000000004'),
  ('musicbrainz','album','7a000000-0000-4000-8000-000000000004','79000000-0000-4000-8000-000000000004');

set local role authenticated;
do $$
declare
  writer uuid := '78000000-0000-4000-8000-000000000001';
  reader uuid := '78000000-0000-4000-8000-000000000002';
  outsider uuid := '78000000-0000-4000-8000-000000000003';
  movie uuid := '79000000-0000-4000-8000-000000000001';
  tv uuid := '79000000-0000-4000-8000-000000000002';
  album uuid := '79000000-0000-4000-8000-000000000003';
  grp uuid := '79000000-0000-4000-8000-000000000004';
  item uuid;
  published timestamptz;
begin
  perform set_config('request.jwt.claim.sub',reader::text,true);
  insert into public.library_entries(user_id,title_id,review) values(reader,movie,'Legacy private');
  perform set_config('nerdo.review_audience','members',true);
  update public.library_entries set review='Still private',rating=3 where title_id=movie;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  insert into public.library_entries(user_id,title_id,review) values(outsider,movie,'No membership');
  insert into expression.members(handle) values('reviewer_3');
  update public.library_entries set review='No backfill' where title_id=movie;
  perform set_config('request.jwt.claim.sub',writer::text,true);
  insert into public.library_entries(user_id,title_id,rating) values(writer,movie,4.5);
  insert into public.library_entries(user_id,title_id,review)
    values(writer,'79000000-0000-4000-8000-000000000005','Unsupported');
  if exists(select from expression.posts) then raise exception 'Private or rating-only publication'; end if;

  begin
    insert into expression.posts(body,audience,review_title_id) values('Forged','members',movie);
    raise exception 'Forged link';
  exception when insufficient_privilege then null; end;
  begin
    insert into expression.posts(body,audience) values(repeat('a',1501),'members');
    raise exception 'Long standalone post';
  exception when check_violation then null; end;
  insert into expression.posts(body,audience,title_id) values('Independent','members',movie);
  update public.library_entries set review=repeat('a',5000),spoiler=true where title_id=movie;
  select id,created into strict item,published from expression.posts
    where author=writer and review_title_id=movie and title_id=movie and destination='feed'
      and review_rating=4.5 and review_spoiler and length(body)=5000;
  insert into public.library_entries(user_id,title_id,review) values(writer,album,'Edition'),(writer,grp,'Group');
  if not exists(select from expression.posts where review_title_id=album and music_kind='album' and
    itunes_id='456' and music_id is null and review_rating is null)
    or not exists(select from expression.posts where review_title_id=grp and music_kind='album' and
    music_id='7a000000-0000-4000-8000-000000000004' and itunes_id is null)
  then raise exception 'Wrong album tag'; end if;
  perform set_config('nerdo.review_audience','private',true);
  insert into public.library_entries(user_id,title_id,review) values(writer,tv,'Private show');
  if not exists(select from expression.posts where review_title_id=tv and title_id=tv and audience='private')
    then raise exception 'Missing TV tag'; end if;

  perform set_config('request.jwt.claim.sub',reader::text,true);
  if exists(select from expression.posts where review_title_id=tv)
     or exists(select from public.library_entries where user_id=writer)
    then raise exception 'Private information visible'; end if;
  insert into expression.hearts(post) values(item);
  insert into expression.comments(post,body) values(item,'Reply');
  perform set_config('request.jwt.claim.sub',writer::text,true);
  update expression.posts set audience='mutuals' where id=item;
  update public.library_entries set review='Edited',spoiler=false where title_id=movie;
  update public.library_entries set rating=null where title_id=movie;
  if not exists(select from expression.posts where id=item and created=published and body='Edited'
    and not review_spoiler and review_rating is null and audience='mutuals')
    or (select count(*) from public.diary where title_id=movie)<>1
    or (select count(*) from public.review_revisions where title_id=movie)<>1
    then raise exception 'Lost post identity, audience, diary or history'; end if;
  insert into expression.follows(target) values(reader);
  perform set_config('request.jwt.claim.sub',reader::text,true);
  if exists(select from expression.comments where post=item) or exists(select from expression.posts where id=item)
    then raise exception 'Mutuals leak'; end if;
  insert into expression.follows(target) values(writer);
  if not exists(select from expression.comments where post=item) or not exists(select from expression.hearts where post=item)
    then raise exception 'Lost interactions'; end if;
  insert into expression.blocks(target) values(writer);
  if exists(select from expression.posts where author=writer) or exists(select from expression.hearts where post=item)
    then raise exception 'Block leak'; end if;
  perform set_config('request.jwt.claim.sub',writer::text,true);
  delete from expression.posts where review_title_id=album;
  update public.library_entries set review='Withdrawn',rating=5 where title_id=album;
  delete from public.library_entries where title_id=grp;
  update public.library_entries set review=null where title_id=movie;
  if exists(select from expression.posts where review_title_id in (movie,album,grp))
    or not exists(select from expression.posts where title_id=movie and body='Independent')
    or not exists(select from public.library_entries where title_id=album and review='Withdrawn')
    then raise exception 'Withdrawal or cascade failed'; end if;
  delete from expression.members where id=writer;
  insert into expression.members(handle) values('reviewer_1');
  update public.library_entries set review='Still withdrawn' where title_id=tv;
  if exists(select from expression.posts where author=writer) then raise exception 'Rejoin resurrected posts'; end if;
end $$;
reset role;

-- A moderator's hidden flag is immutable for the writer. The sync trigger
-- still updates the hidden row and removes it when its review is cleared.
set local role authenticated;
do $$ begin
  perform set_config('request.jwt.claim.sub','78000000-0000-4000-8000-000000000001',true);
  perform set_config('nerdo.review_audience','members',true);
  update public.library_entries set review='New thread' where title_id='79000000-0000-4000-8000-000000000001';
end $$;
reset role;
update expression.posts set hidden=true where review_title_id='79000000-0000-4000-8000-000000000001';
set local role authenticated;
update public.library_entries set review='Edited under moderation' where title_id='79000000-0000-4000-8000-000000000001';
reset role;
do $$ begin
  if not exists(select from expression.posts where body='Edited under moderation' and hidden)
    then raise exception 'Edit bypassed moderation'; end if;
end $$;
set local role authenticated;
update public.library_entries set review=null where title_id='79000000-0000-4000-8000-000000000001';
reset role;
do $$ begin
  if exists(select from expression.posts where review_title_id='79000000-0000-4000-8000-000000000001')
    then raise exception 'Hidden post survived review deletion'; end if;
end $$;
select pass('Review synchronization respects membership, audiences, blocks, existing posts and interactions');
select * from finish();
rollback;
