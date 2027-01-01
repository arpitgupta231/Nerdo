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


insert into expression.community_joins(owner,topic,joined_at)
select id,'album',now()-interval '1 minute' from expression.members where handle='reviewer_1';
set local role authenticated;
do $$
declare
 w uuid := '78000000-0000-4000-8000-000000000001';
 r uuid := '78000000-0000-4000-8000-000000000002';
 film uuid := '79000000-0000-4000-8000-000000000001';
 tv uuid := '79000000-0000-4000-8000-000000000002';
 p uuid;
begin
 perform set_config('request.jwt.claim.sub',w::text,true);
 insert into expression.posts(body,audience,destination) values ('ordinary','followers','feed');
 insert into expression.follows(target) values(r);
 perform set_config('nerdo.review_audience','followers',true);
 insert into public.library_entries(user_id,title_id,review,rating) values(w,film,'review',4);
 select id into strict p from expression.posts where review_title_id=film;
 perform set_config('nerdo.review_audience','community:tv',true);
 begin
   insert into public.library_entries(user_id,title_id,review) values(w,tv,'not joined');
   raise exception 'non-member posted to a community';
 exception when insufficient_privilege then null; end;
 perform set_config('nerdo.review_audience','community:album',true);
 insert into public.library_entries(user_id,title_id,review) values(w,tv,'independent tag');
 delete from expression.follows where target=r;
 perform set_config('request.jwt.claim.sub',r::text,true);
 if exists(select from expression.posts where author=w) then raise exception 'outsider read'; end if;
 insert into expression.follows(target) values(w);
 if (select count(*) from expression.posts where author=w)<>2 or expression.mutual(w) then raise exception 'follower visibility'; end if;
 insert into expression.comments(post,body) values(p,'reply');
 insert into expression.hearts(post) values(p);
 perform set_config('request.jwt.claim.sub',w::text,true);
 if (select count(*) from expression.notifications where post_id=p)<>2 then raise exception 'missing alerts'; end if;
 perform set_config('request.jwt.claim.sub',r::text,true);
 delete from expression.follows where target=w;
 if exists(select from expression.comments where post=p) or exists(select from expression.hearts where post=p)
 or exists(select from expression.posts where author=w) then raise exception 'unfollow leak'; end if;
 begin
   insert into expression.comments(post,body) values(p,'forbidden');
   raise exception 'unauthorized comment';
 exception when insufficient_privilege then null; end;
 if expression.route_review(film,'followers','members') then raise exception 'foreign edit'; end if;
 insert into expression.community_joins(topic) values('album');
 if not exists(select from expression.posts where title_id=tv and destination='album') then raise exception 'missing community review'; end if;
 insert into expression.blocks(target) values(w);
 if exists(select from expression.posts where author=w) then raise exception 'block leak'; end if;
 delete from expression.blocks where target=w;
 perform set_config('request.jwt.claim.sub',w::text,true);
 if exists(select from expression.notifications where post_id=p) then raise exception 'alert leak'; end if;
 delete from expression.community_joins where topic='album';
 perform set_config('request.jwt.claim.sub',r::text,true);
 if exists(select from expression.posts where author=w) then raise exception 'writer left'; end if;
end $$;
select pass('Follower and community routes, notifications, interactions and revocation');
select * from finish();
rollback;
