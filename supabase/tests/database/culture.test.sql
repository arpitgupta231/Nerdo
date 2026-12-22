begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
select private.import_titles('test','[{"externalId":"9","kind":"movie","title":"Film","overview":"","genres":["Drama"],"directors":["Director"],"cast":[]}]');
select set_config('test.title',(select title_id::text from public.catalog_identifiers where provider='test' and kind='movie'),true);
insert into public.profiles(id,username,display_name) values
 ('10000000-0000-4000-8000-000000000001','user_one','One'),
 ('10000000-0000-4000-8000-000000000002','user_two','Two');
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000003');
insert into public.catalog_titles(kind,title) values('movie','Second');
select set_config('test.other',(select id::text from public.catalog_titles where title='Second' limit 1),true);
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
do $$
declare tid uuid:=current_setting('test.title')::uuid;
begin
 begin insert into public.library_entries(user_id,title_id,rating) values(auth.uid(),tid,4);
 raise exception 'rating before onboarding'; exception when insufficient_privilege then null; end;
 begin insert into public.diary(user_id,title_id,watched_on) values(auth.uid(),tid,current_date);
 raise exception 'diary before onboarding'; exception when insufficient_privilege then null; end;
 begin insert into public.collection_items(user_id,collection_id,title_id) values(auth.uid(),gen_random_uuid(),tid);
 raise exception 'item before onboarding'; exception when insufficient_privilege then null; end;
 begin
   insert into public.collections(user_id,name) values(auth.uid(),'early');
   raise exception 'unonboarded write';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$
declare tid uuid:=current_setting('test.title')::uuid;
cid uuid;
begin
 begin
 insert into public.library_entries(user_id,title_id,rating) values(auth.uid(),tid,3.7);
 raise exception 'bad rating accepted';
 exception when check_violation then null; end;
 insert into public.library_entries(user_id,title_id,rating,review) values(auth.uid(),tid,4,'private');
 insert into public.diary(user_id,title_id,watched_on) values(auth.uid(),tid,current_date);
 insert into public.collections(user_id,name) values(auth.uid(),'list') returning id into cid;
 perform set_config('test.collection',cid::text,true);
 insert into public.collection_items(user_id,collection_id,title_id) values(auth.uid(),cid,tid);
 begin insert into public.diary(user_id,title_id,watched_on,created_at) values(auth.uid(),tid,current_date,now()); raise exception 'diary timestamp forged';
 exception when insufficient_privilege then null; end;
 begin insert into public.collections(id,user_id,name) values(gen_random_uuid(),auth.uid(),'fake'); raise exception 'collection id forged';
 exception when insufficient_privilege then null; end;
 begin update public.library_entries set user_id=auth.uid(); raise exception 'owner editable';
 exception when insufficient_privilege then null; end;
 begin update public.library_entries set updated_at=now(); raise exception 'timestamp forged';
 exception when insufficient_privilege then null; end;
 begin insert into public.collections(user_id,name,created_at) values(auth.uid(),'list',now()); raise exception 'created_at forged';
 exception when insufficient_privilege then null; end;
 begin update public.library_entries set review=E' \t'; raise exception 'blank review';
 exception when check_violation then null; end;
 begin update public.library_entries set review=null,spoiler=true; raise exception 'orphan spoiler';
 exception when check_violation then null; end;
 begin insert into public.diary(user_id,title_id,watched_on) values(auth.uid(),tid,current_date+4); raise exception 'future date';
 exception when check_violation then null; end;
 begin update public.catalog_titles set rating_sum=0; raise exception 'aggregate forged';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$
declare tid uuid:=current_setting('test.title')::uuid;
begin
 if exists(select from public.library_entries) or exists(select from public.diary) or exists(select from public.collections) or exists(select from public.collection_items) then raise exception 'cross-account read'; end if;
 update public.library_entries set rating=1;
 if found then raise exception 'cross-owner update'; end if;
 delete from public.collections;
 if found then raise exception 'cross-owner deletion'; end if;
 begin insert into public.diary(user_id,title_id,watched_on) values('10000000-0000-4000-8000-000000000001',tid,current_date); raise exception 'owner forged';
 exception when insufficient_privilege then null; end;
 begin insert into public.collection_items(user_id,collection_id,title_id) values(auth.uid(),current_setting('test.collection')::uuid,current_setting('test.other')::uuid); raise exception 'collection stolen';
 exception when foreign_key_violation then null; end;
 insert into public.library_entries(user_id,title_id,rating) values(auth.uid(),tid,5);
 update public.library_entries set rating=3.5;
 if not exists(select from public.catalog_titles where id=tid and average=3.75 and rating_count=2) then raise exception 'bad average'; end if;
 delete from public.library_entries;
 if not exists(select from public.catalog_titles where id=tid and average=4 and rating_count=1) then raise exception 'bad removal'; end if;
end $$;
reset role;
-- Simulate a legacy row whose profile has been removed.
delete from public.profiles where id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$
begin
 if exists(select from public.library_entries) or exists(select from public.diary) or exists(select from public.collections)
 or exists(select from public.collection_items) then raise exception 'read without profile'; end if;
end $$;
reset role;
select pass('native averages and private library policies');
select * from finish();
rollback;
