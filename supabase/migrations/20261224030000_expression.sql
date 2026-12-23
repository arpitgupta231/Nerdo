-- Keep this schema outside the Data API. No grants on private culture records.
create schema expression;
revoke all on schema expression from public, anon, authenticated;
grant usage on schema expression to authenticated;
alter table public.profiles add unique(id,username);
create table expression.members(
 id uuid primary key default auth.uid(), handle text unique not null,
 foreign key(id,handle) references public.profiles(id,username) on update cascade on delete cascade
);
create table expression.blocks(
 owner uuid default auth.uid() references public.profiles on delete cascade,
 target uuid references public.profiles on delete cascade, primary key(owner,target), check(owner<>target)
);
create index blocks_reverse on expression.blocks(target,owner);
create table expression.follows(
 owner uuid default auth.uid() references expression.members on delete cascade,
 target uuid references expression.members on delete cascade, primary key(owner,target), check(owner<>target)
);
create index follows_reverse on expression.follows(target,owner);
create table expression.posts(
 id uuid primary key default gen_random_uuid(),
 author uuid not null default auth.uid() references expression.members on delete cascade,
 created timestamptz(3) not null default clock_timestamp(),
 body text not null check(length(body)<=1500 and body ~ '[^[:space:]]'),
 audience text not null check(audience in ('members','mutuals','private')),
 title_id uuid references public.catalog_titles, music_id uuid, music_kind text,
 check((music_id is null and music_kind is null) or
 (music_id is not null and music_kind is not null and music_kind in ('album','artist') and title_id is null)),
 hidden boolean not null default false
);
create index feed_order on expression.posts(created desc,id desc) where not hidden;
create index author_posts on expression.posts(author,created desc,id desc);
create index title_posts on expression.posts(title_id) where title_id is not null;
create table expression.comments(
 id uuid primary key default gen_random_uuid(), post uuid not null references expression.posts on delete cascade,
 author uuid not null default auth.uid() references expression.members on delete cascade,
 created timestamptz not null default clock_timestamp(),
 body text not null check(length(body)<=500 and body ~ '[^[:space:]]'),
 hidden boolean not null default false
);
create index thread_order on expression.comments(post,created,id);
create index comment_writer on expression.comments(author);
create table expression.hearts(
 post uuid references expression.posts on delete cascade,
 author uuid default auth.uid() references expression.members on delete cascade, primary key(post,author)
);
create index heart_writer on expression.hearts(author);
create table expression.moderators(id uuid primary key references public.profiles on delete cascade);
create table expression.reports(
 id uuid primary key default gen_random_uuid(),
 reporter uuid not null default auth.uid() references public.profiles on delete cascade,
 post uuid references expression.posts on delete cascade, comment_id uuid references expression.comments on delete cascade,
 check(num_nonnulls(post,comment_id)=1),
 reason text not null check(length(reason)<=300 and reason ~ '[^[:space:]]'),
 excerpt text not null, decision text check(decision in ('dismiss','hide')),
 subject uuid not null, reviewed_by uuid, created timestamptz not null default clock_timestamp(),
 unique(reporter,post), unique(reporter,comment_id)
);
create index pending_reports on expression.reports(created) where decision is null;
create index reported_post on expression.reports(post);
create index reported_comment on expression.reports(comment_id);

-- Only expose viewer-relative predicates. No raw reverse lists. Mutual status is visible to participants.
create function expression.allowed(other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from expression.members where id=auth.uid())
 and exists(select from expression.members where id=other)
 and not exists(select from expression.blocks where (owner=auth.uid() and target=other) or (owner=other and target=auth.uid()))
$$;
create function expression.mutual(other uuid) returns boolean language sql stable security definer set search_path='' as $$
 select expression.allowed(other) and exists(select from expression.follows where owner=auth.uid() and target=other)
 and exists(select from expression.follows where owner=other and target=auth.uid())
$$;
create function expression.cut_ties() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from expression.follows where (owner=new.owner and target=new.target) or (owner=new.target and target=new.owner);
 return new;
end $$;
create trigger sever after insert on expression.blocks for each row execute function expression.cut_ties();

-- Snapshot only content visible through the reporter's own RLS policies.
create function expression.capture() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.post is not null then
 select body,author into new.excerpt,new.subject from expression.posts where id=new.post and author<>auth.uid();
 else
 select body,author into new.excerpt,new.subject from expression.comments where id=new.comment_id and author<>auth.uid();
 end if;
 if new.excerpt is null then raise insufficient_privilege; end if;
 return new;
end $$;
create trigger capture before insert on expression.reports for each row execute function expression.capture();
create function expression.review() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.decision is not null or new.decision is null or not exists(select from expression.moderators where id=auth.uid()) then raise insufficient_privilege; end if;
 new.reviewed_by:=auth.uid();
 if new.decision='hide' then
 update expression.posts set hidden=true where id=old.post;
 update expression.comments set hidden=true where id=old.comment_id;
 end if;
 return new;
end $$;
create trigger review before update on expression.reports for each row execute function expression.review();
revoke all on all functions in schema expression from public,anon,authenticated;
grant execute on function expression.allowed(uuid),expression.mutual(uuid) to authenticated;
revoke all on all tables in schema expression from public,anon,authenticated;
alter table expression.members enable row level security;
alter table expression.follows enable row level security;
alter table expression.blocks enable row level security;
alter table expression.posts enable row level security;
alter table expression.comments enable row level security;
alter table expression.hearts enable row level security;
alter table expression.reports enable row level security;
alter table expression.moderators enable row level security;

grant select,insert(handle),delete on expression.members to authenticated;
create policy directory on expression.members for select to authenticated using(expression.allowed(id));
create policy join_space on expression.members for insert to authenticated with check(id=auth.uid());
create policy leave_space on expression.members for delete to authenticated using(id=auth.uid());
grant select,insert(target),delete on expression.blocks,expression.follows to authenticated;
create policy my_blocks on expression.blocks to authenticated using(owner=auth.uid())
 with check(owner=auth.uid() and exists(select from expression.members where id=auth.uid()));
create policy my_follows on expression.follows to authenticated using(owner=auth.uid() and expression.allowed(target))
 with check(owner=auth.uid() and expression.allowed(target));
grant select,insert(body,audience,title_id,music_id,music_kind),update(audience),delete on expression.posts to authenticated;
create policy visible on expression.posts for select to authenticated using(not hidden and expression.allowed(author)
 and (author=auth.uid() or audience='members' or (audience='mutuals' and expression.mutual(author))));
create policy publish on expression.posts for insert to authenticated with check(author=auth.uid() and expression.allowed(author)
 and (title_id is null or exists(select from public.catalog_titles t where t.id=title_id and t.kind in ('movie','tv'))));
create policy audience on expression.posts for update to authenticated using(author=auth.uid() and not hidden) with check(author=auth.uid() and not hidden);
create policy withdraw on expression.posts for delete to authenticated using(author=auth.uid());
grant select,insert(post,body),delete on expression.comments to authenticated;
grant select,insert(post),delete on expression.hearts to authenticated;
create policy read_comments on expression.comments for select to authenticated using(not hidden and expression.allowed(author) and exists(select from expression.posts where id=post));
create policy reply on expression.comments for insert to authenticated with check(author=auth.uid() and exists(select from expression.posts where id=post));
create policy remove_reply on expression.comments for delete to authenticated using(author=auth.uid());
create policy read_hearts on expression.hearts for select to authenticated using(expression.allowed(author) and exists(select from expression.posts where id=post));
create policy react on expression.hearts for insert to authenticated with check(author=auth.uid() and exists(select from expression.posts where id=post));
create policy undo on expression.hearts for delete to authenticated using(author=auth.uid());
grant select on expression.moderators to authenticated;
create policy staff on expression.moderators for select to authenticated using(id=auth.uid());
grant insert(post,comment_id,reason),select(id,reason,excerpt,created,decision),update(decision) on expression.reports to authenticated;
create policy report on expression.reports for insert to authenticated with check(reporter=auth.uid());
create policy queue on expression.reports for select to authenticated using(auth.uid() not in (reporter,subject) and exists(select from expression.moderators));
create policy decide on expression.reports for update to authenticated using(auth.uid() not in (reporter,subject) and decision is null and exists(select from expression.moderators)) with check(decision is not null and exists(select from expression.moderators));
