begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
select private.import_titles('test','[{"externalId":"9","kind":"movie","title":"Film","overview":"","genres":["Drama"],"directors":["Director"],"cast":[]}]');
select set_config('test.title',(select title_id::text from public.catalog_identifiers where provider='test' and kind='movie'),true);
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$
declare tid uuid:=current_setting('test.title')::uuid;
begin
 begin
 insert into public.library_entries(user_id,title_id,rating) values(auth.uid(),tid,3.7);
 raise exception 'bad rating accepted';
 exception when check_violation then null; end;
 insert into public.library_entries(user_id,title_id,rating,review) values(auth.uid(),tid,4,'private');
 insert into public.diary(user_id,title_id,watched_on) values(auth.uid(),tid,current_date);
 insert into public.collections(id,user_id,name) values('20000000-0000-4000-8000-000000000001',auth.uid(),'list');
 insert into public.collection_items(user_id,collection_id,title_id) values(auth.uid(),'20000000-0000-4000-8000-000000000001',tid);
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$
declare tid uuid:=current_setting('test.title')::uuid;
begin
 if exists(select from public.library_entries) or exists(select from public.diary) or exists(select from public.collections) or exists(select from public.collection_items) then raise exception 'cross-account read'; end if;
 insert into public.library_entries(user_id,title_id,rating) values(auth.uid(),tid,5);
 update public.library_entries set rating=3.5;
 if not exists(select from public.catalog_titles where id=tid and average=3.75 and rating_count=2) then raise exception 'bad average'; end if;
 delete from public.library_entries;
 if not exists(select from public.catalog_titles where id=tid and average=4 and rating_count=1) then raise exception 'bad removal'; end if;
end $$;
reset role;
select pass('native averages and private library policies');
select * from finish();
rollback;
