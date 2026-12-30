begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

-- This suite uses synthetic accounts only, rolled back after the assertions.
insert into auth.users(id)
  select ('43000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1, 3) n;
insert into public.profiles(id, username, display_name)
  select ('43000000-0000-4000-8000-00000000000'||n)::uuid, 'dest'||n, 'Destination test'
  from generate_series(1, 3) n;
insert into expression.members(id, handle)
  select id, username from public.profiles where username in ('dest1','dest2','dest3');
insert into expression.community_joins(owner,topic,joined_at) values
 ('43000000-0000-4000-8000-000000000001','movie','2020-01-01'),
 ('43000000-0000-4000-8000-000000000002','movie','2020-01-01'),
 ('43000000-0000-4000-8000-000000000003','tv','2020-01-01');
insert into public.catalog_titles(id,kind,title) values
 ('44000000-0000-4000-8000-000000000001','movie','Destination film'),
 ('44000000-0000-4000-8000-000000000002','tv','Destination series');
-- Existing legacy posts were already visible to Feed participants, independent of topic.
insert into expression.posts(id,author,title_id,body,created,audience,destination)
 values ('45000000-0000-4000-8000-000000000001','43000000-0000-4000-8000-000000000001',
 '44000000-0000-4000-8000-000000000001','Legacy','2021-01-01','members',null);

set local role authenticated;
do $$
declare
 writer uuid := '43000000-0000-4000-8000-000000000001';
 reader uuid := '43000000-0000-4000-8000-000000000002';
 outsider uuid := '43000000-0000-4000-8000-000000000003';
 film uuid := '44000000-0000-4000-8000-000000000001';
 series uuid := '44000000-0000-4000-8000-000000000002';
 legacy uuid := '45000000-0000-4000-8000-000000000001';
 untagged uuid; tagged uuid; feed uuid; reply_id uuid;
begin
 perform set_config('request.jwt.claim.sub',writer::text,true);
 -- Destination/topic does not depend on attached media.
 insert into expression.posts(body,audience,destination) values ('Movie discussion','members','movie')
   returning id into untagged;
 insert into expression.posts(body,audience,destination,title_id) values ('TV review in Movies','members','movie',series)
   returning id into tagged;
 insert into expression.posts(body,audience,title_id) values ('Feed movie review','members',film)
   returning id into feed;
 if (select destination from expression.posts where id=feed) <> 'feed'
 then raise exception 'New omitted destination did not default to Feed'; end if;
 begin
   insert into expression.posts(body,audience,destination) values ('Forged legacy','members',null);
   raise exception 'Legacy NULL accepted for new authenticated insert';
 exception when insufficient_privilege then null; end;
 begin
   insert into expression.posts(body,audience,destination) values ('Unknown topic','members','unknown');
   raise exception 'Unknown topic accepted';
 exception when insufficient_privilege or check_violation then null; end;
 begin
   insert into expression.posts(body,audience,destination) values ('Missing membership','members','tv');
   raise exception 'Publication allowed in unjoined community';
 exception when insufficient_privilege then null; end;
 begin
   insert into expression.posts(body,audience,destination) values ('Silent private assignment','private','movie');
   raise exception 'Community post created with private audience';
 exception when insufficient_privilege then null; end;
 begin
   update expression.posts set destination='feed' where id=tagged;
   raise exception 'Destination not immutable';
 exception when insufficient_privilege then null; end;

 perform set_config('request.jwt.claim.sub',outsider::text,true);
 if exists(select from expression.posts where id in (untagged,tagged))
    or expression.community_post_visible(tagged)
    or expression.in_community('movie',tagged)
 then raise exception 'Community-only post revealed outside joined topic'; end if;
 if (select count(*) from expression.posts where id in (legacy,feed)) <> 2
 then raise exception 'Legacy or Feed audience unexpectedly narrowed'; end if;
 begin
   insert into expression.comments(post,body) values (tagged,'Outsider reply');
   raise exception 'Outsider replied to community post';
 exception when insufficient_privilege then null; end;
 begin
   insert into expression.hearts(post) values (tagged);
   raise exception 'Outsider reacted to community post';
 exception when insufficient_privilege then null; end;
 begin
   insert into expression.reports(post,reason) values (tagged,'Outsider report');
   raise exception 'Outsider reported inaccessible community content';
 exception when insufficient_privilege then null; end;

 perform set_config('request.jwt.claim.sub',reader::text,true);
 if (select count(*) from expression.posts where id in (untagged,tagged)) <> 2
    or not expression.in_community('movie',untagged)
    or not expression.in_community('movie',tagged)
    or expression.in_community('tv',tagged)
    or expression.in_community('movie',feed)
    or not expression.in_community('movie',legacy)
 then raise exception 'Explicit, legacy or independent tag routing is wrong'; end if;
 insert into expression.comments(post,body) values (tagged,'Joined reply') returning id into reply_id;
 insert into expression.hearts(post) values (tagged);
 insert into expression.reports(post,reason) values (tagged,'Joined report');

 perform set_config('request.jwt.claim.sub',writer::text,true);
 update expression.posts set audience='private' where id=tagged;
 perform set_config('request.jwt.claim.sub',reader::text,true);
 if exists(select from expression.posts where id=tagged)
    or exists(select from expression.comments where id=reply_id)
    or exists(select from expression.hearts where post=tagged)
    or expression.in_community('movie',tagged)
 then raise exception 'Audience narrowing did not protect thread'; end if;
 perform set_config('request.jwt.claim.sub',writer::text,true);
 update expression.posts set audience='mutuals' where id=tagged;
 insert into expression.follows(target) values(reader), (outsider);
 perform set_config('request.jwt.claim.sub',reader::text,true);
 if exists(select from expression.posts where id=tagged)
 then raise exception 'Nonmutual community member viewed narrowed audience'; end if;
 insert into expression.follows(target) values(writer);
 if not exists(select from expression.posts where id=tagged) or expression.in_community('movie',tagged)
 then raise exception 'Mutual sharing or Members-only community timeline lost'; end if;
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 insert into expression.follows(target) values(writer);
 if exists(select from expression.posts where id=tagged)
 then raise exception 'Mutual audience bypassed community membership'; end if;
 perform set_config('request.jwt.claim.sub',writer::text,true);
 update expression.posts set audience='members' where id=tagged;
 perform set_config('request.jwt.claim.sub',reader::text,true);
 if not exists(select from expression.posts where id=tagged)
 then raise exception 'Joined reader could not see restored Members audience'; end if;
 delete from expression.community_joins where topic='movie';
 if exists(select from expression.posts where id=tagged)
    or exists(select from expression.comments where id=reply_id)
 then raise exception 'Reader withdrawal did not hide related content'; end if;
 insert into expression.community_joins(topic) values ('movie');
 if not exists(select from expression.posts where id=tagged)
 then raise exception 'Reader rejoin did not restore eligible view'; end if;
 insert into expression.blocks(target) values (writer);
 if exists(select from expression.posts where id=tagged)
    or expression.in_community('movie',tagged)
 then raise exception 'Bidirectional block lost'; end if;
 delete from expression.blocks where target=writer;

 perform set_config('request.jwt.claim.sub',writer::text,true);
 delete from expression.community_joins where topic='movie';
 if not exists(select from expression.posts where id=tagged)
 then raise exception 'Author lost own post management on withdrawal'; end if;
 insert into expression.community_joins(topic) values ('movie');
 perform set_config('request.jwt.claim.sub',reader::text,true);
 if exists(select from expression.posts where id in (untagged,tagged))
    or exists(select from expression.comments where id=reply_id)
    or expression.in_community('movie',tagged)
 then raise exception 'Old community post resurfaced after author rejoined'; end if;
 if not exists(select from expression.posts where id in (legacy,feed))
 then raise exception 'Legacy or Feed access changed on community withdrawal'; end if;
end $$;
reset role;
select pass('Independent destinations enforce writer and reader membership, audience, legacy routing and blocks');
select * from finish();
rollback;
