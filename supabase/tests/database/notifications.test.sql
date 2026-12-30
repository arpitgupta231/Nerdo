begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id)
  select ('46000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3) n;
insert into public.profiles(id,username,display_name)
  select ('46000000-0000-4000-8000-00000000000'||n)::uuid,'notify'||n,'Notification test'
    from generate_series(1,3) n;
insert into expression.members(id,handle)
  select id,username from public.profiles where username in ('notify1','notify2','notify3');
insert into expression.community_joins(owner,topic,joined_at) values
 ('46000000-0000-4000-8000-000000000001','movie','2020-01-01'),
 ('46000000-0000-4000-8000-000000000002','movie','2020-01-01');
set local role authenticated;
do $$
declare
 owner_id uuid := '46000000-0000-4000-8000-000000000001';
 actor_id uuid := '46000000-0000-4000-8000-000000000002';
 outsider uuid := '46000000-0000-4000-8000-000000000003';
 public_post uuid; private_post uuid; community_post uuid; reply_id uuid; notice_id uuid;
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 insert into expression.posts(body,audience,destination) values('Public','members','feed') returning id into public_post;
 insert into expression.posts(body,audience,destination) values('Private','private','feed') returning id into private_post;
 insert into expression.posts(body,audience,destination) values('Community','members','movie') returning id into community_post;
 insert into expression.hearts(post) values(private_post);
 if exists(select from expression.notifications) then raise exception 'Self notification'; end if;
 perform set_config('request.jwt.claim.sub',actor_id::text,true);
 insert into expression.follows(target) values(owner_id) on conflict do nothing;
 insert into expression.follows(target) values(owner_id) on conflict do nothing;
 insert into expression.hearts(post) values(public_post),(community_post) on conflict do nothing;
 insert into expression.hearts(post) values(public_post) on conflict do nothing;
 insert into expression.comments(post,body) values(public_post,'Reply') returning id into reply_id;
 begin
   insert into expression.hearts(post) values(private_post);
   raise exception 'Inaccessible private post accepted';
 exception when insufficient_privilege then null; end;
 if exists(select from expression.notifications) then raise exception 'Actor sees recipient inbox'; end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 if (select count(*) from expression.notifications) <> 4
 then raise exception 'Expected four distinct notifications'; end if;
 select id into notice_id from expression.notifications where kind='follow';
 perform set_config('request.jwt.claim.sub',outsider::text,true);
 update expression.notifications set read=true where id=notice_id;
 if exists(select from expression.notifications) or expression.notification_visible(notice_id)
 then raise exception 'Other inbox exposed'; end if;
 begin
   insert into expression.notifications(recipient,actor,kind) values(outsider,owner_id,'follow');
   raise exception 'Forged notification';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 if (select read from expression.notifications where id=notice_id) then raise exception 'Outsider mutated read status'; end if;
 update expression.notifications set read=true where id=notice_id;
 update expression.notifications set read=true where id=notice_id;
 if not (select read from expression.notifications where id=notice_id) then raise exception 'Read flag missing'; end if;
 update expression.posts set audience='private' where id=public_post;
 if exists(select from expression.notifications where post_id=public_post)
 then raise exception 'Private audience retained notification'; end if;
 update expression.posts set audience='members' where id=public_post;
 perform set_config('request.jwt.claim.sub',actor_id::text,true);
 delete from expression.community_joins where topic='movie';
 delete from expression.comments where id=reply_id;
 delete from expression.hearts where post=public_post;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 if (select count(*) from expression.notifications) <> 1
 then raise exception 'Deleted source or community exit retained notification'; end if;
 insert into expression.blocks(target) values(actor_id);
 if exists(select from expression.notifications) then raise exception 'Blocked actor notification'; end if;
 delete from expression.blocks where target=actor_id;
 if exists(select from expression.notifications) then raise exception 'Old notification returned after unblock'; end if;
end $$;
reset role;
select pass('Notifications are transactional, recipient-only, private-aware and revocable');
select * from finish();
rollback;
