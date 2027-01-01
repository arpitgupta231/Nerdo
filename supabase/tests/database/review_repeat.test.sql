begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
insert into auth.users(id) select ('88000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,2)n;
insert into public.profiles(id,username,display_name)
  select ('88000000-0000-4000-8000-00000000000'||n)::uuid,'repeat_'||n,'Reviewer' from generate_series(1,2)n;
insert into expression.members(id,handle) select id,username from public.profiles where username in ('repeat_1','repeat_2');
insert into public.catalog_titles(id,kind,title) values ('89000000-0000-4000-8000-000000000001','movie','Film');

set local role authenticated;
do $$
declare
  w uuid := '88000000-0000-4000-8000-000000000001';
  r uuid := '88000000-0000-4000-8000-000000000002';
  film uuid := '89000000-0000-4000-8000-000000000001';
  original uuid;
  linked uuid;
begin
  perform set_config('request.jwt.claim.sub',w::text,true);
  perform set_config('nerdo.review_audience','members',true);
  insert into public.library_entries(user_id,title_id,review) values(w,film,'Review');
  select id into strict original from public.diary where title_id=film;
  if not exists(select from expression.posts where review_title_id=film and not review_repeat)
    then raise exception 'unexpected historical badge'; end if;
  if has_column_privilege('expression.posts','review_repeat','UPDATE,INSERT')
    or has_column_privilege('public.library_entries','review_repeat_id','UPDATE,INSERT')
    then raise exception 'direct repeat mutation'; end if;
  if expression.set_review_repeat(film,current_date,gen_random_uuid())
    then raise exception 'invalid prior log'; end if;
  if not expression.set_review_repeat(film,current_date,original)
    or not expression.set_review_repeat(film,current_date,original)
    then raise exception 'repeat save failed'; end if;
  select review_repeat_id into strict linked from public.library_entries where title_id=film;
  if linked is null or linked=original or (select count(*) from public.diary where title_id=film)<>2
    then raise exception 'duplicate or missing log'; end if;

  perform set_config('request.jwt.claim.sub',r::text,true);
  if not exists(select from expression.posts where review_title_id=film and review_repeat)
    or exists(select from public.diary where title_id=film)
    or exists(select from public.library_entries where title_id=film)
    or expression.set_review_repeat(film,null,linked)
    then raise exception 'viewer repeat isolation'; end if;
  perform set_config('request.jwt.claim.sub',w::text,true);
  delete from public.diary where id=linked;
  if exists(select from expression.posts where review_title_id=film and review_repeat)
    then raise exception 'deleted log retained label'; end if;
  perform expression.set_review_repeat(film,current_date,original);
  update public.library_entries set review=null where title_id=film;
  if exists(select from expression.posts where review_title_id=film)
    or exists(select from public.library_entries where review_repeat_id is not null)
    or (select count(*) from public.diary where title_id=film)<>2
    then raise exception 'review deletion changed history or retained link'; end if;
end $$;
reset role;
select pass('Only the reviewer can confirm a repeat and readers see only the label');
select * from finish();
rollback;
