begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) values
 ('51000000-0000-4000-8000-000000000001'),
 ('51000000-0000-4000-8000-000000000002');
insert into public.profiles(id,username,display_name) values
 ('51000000-0000-4000-8000-000000000001','tag_writer','Writer'),
 ('51000000-0000-4000-8000-000000000002','tag_viewer','Viewer');
insert into expression.members(id,handle) values
 ('51000000-0000-4000-8000-000000000001','tag_writer');
insert into public.catalog_titles(id,kind,title) values
 ('52000000-0000-4000-8000-000000000001','movie','Tagged title'),
 ('52000000-0000-4000-8000-000000000002','tv','Different title');
insert into public.library_entries(user_id,title_id,review) values
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Private library review');

-- Seed deterministic author membership and only post-tag data for the exact
-- identifiers used by the related-posts endpoint.
insert into expression.community_joins(owner,topic,joined_at) values
 ('51000000-0000-4000-8000-000000000001','album','2020-01-01');
insert into expression.posts(author,title_id,body,audience,created,destination,hidden) values
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Members review','members','2021-01-01','feed',false),
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Private post','private','2021-01-01','feed',false),
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Mutual review','mutuals','2021-01-01','feed',false),
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Community review','members','2021-01-01','album',false),
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','Moderated','members','2021-01-01','feed',true),
 ('51000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000002','Unrelated','members','2021-01-01','feed',false);
insert into expression.posts(author,music_id,music_kind,body,audience,created,destination) values
 ('51000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000001','album','Album review','members','2021-01-01','feed'),
 ('51000000-0000-4000-8000-000000000001','53000000-0000-4000-8000-000000000001','artist','Artist post','members','2021-01-01','feed');

set local role authenticated;
do $$
declare
 writer uuid := '51000000-0000-4000-8000-000000000001';
 viewer uuid := '51000000-0000-4000-8000-000000000002';
 title uuid := '52000000-0000-4000-8000-000000000001';
 music uuid := '53000000-0000-4000-8000-000000000001';
begin
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 if exists(select from expression.posts p join expression.members m on m.id=p.author where p.title_id=title)
 then raise exception 'Related content before Feed opt-in'; end if;

 perform set_config('request.jwt.claim.sub',writer::text,true);
 if (select count(*) from expression.posts p join expression.members m on m.id=p.author where p.title_id=title and not p.hidden)<>4
 then raise exception 'Own tagged posts missing or moderated content visible'; end if;

 perform set_config('request.jwt.claim.sub',viewer::text,true);
 insert into expression.members(handle) values ('tag_viewer');
 if array(select p.body from expression.posts p join expression.members m on m.id=p.author where p.title_id=title and not p.hidden order by p.body)<>array['Members review']
 then raise exception 'Title scope, private or community leak'; end if;
 if array(select p.body from expression.posts p join expression.members m on m.id=p.author where p.music_id=music and p.music_kind='album' and not p.hidden)<>array['Album review']
 or array(select p.body from expression.posts p join expression.members m on m.id=p.author where p.music_id=music and p.music_kind='artist' and not p.hidden)<>array['Artist post']
 then raise exception 'Album and artist tag identities crossed'; end if;
 if exists(select from public.library_entries where user_id=writer)
 then raise exception 'Other member private Library visible'; end if;

 insert into expression.follows(target) values(writer);
 perform set_config('request.jwt.claim.sub',writer::text,true);
 insert into expression.follows(target) values(viewer);
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 if array(select p.body from expression.posts p join expression.members m on m.id=p.author where p.title_id=title and not p.hidden order by p.body)<>array['Members review','Mutual review']
 then raise exception 'Mutual visibility mismatch'; end if;
 insert into expression.community_joins(topic) values('album');
 if array(select p.body from expression.posts p join expression.members m on m.id=p.author where p.title_id=title and not p.hidden order by p.body)<>array['Community review','Members review','Mutual review']
 then raise exception 'Independent community destination/tag mismatch'; end if;
 delete from expression.community_joins where topic='album';
 if exists(select from expression.posts where title_id=title and body='Community review')
 then raise exception 'Community post visible after leaving'; end if;
 insert into expression.blocks(target) values(writer);
 if exists(select from expression.posts where title_id=title or music_id=music)
 then raise exception 'Blocked author leaked in related posts'; end if;

 perform set_config('request.jwt.claim.sub',writer::text,true);
 if not exists(select from expression.posts where title_id=title and body='Private post')
 then raise exception 'Own private tagged post hidden from owner'; end if;
end $$;
reset role;
select pass('Related posts honor exact media identity, community, audience, blocks, opt-in and moderation');
select * from finish();
rollback;
