-- A removed reviewer must not prevent profile deletion or reopen a decision.
alter table expression.reports
 add constraint report_subject_fk foreign key(subject) references public.profiles(id) on delete cascade,
 add constraint report_reviewer_fk foreign key(reviewed_by) references public.profiles(id) on delete set null;
create index report_subject on expression.reports(subject);
create index report_reviewer on expression.reports(reviewed_by) where reviewed_by is not null;

create or replace function expression.review() returns trigger
language plpgsql security definer set search_path='' as $$
declare reviewer uuid:=auth.uid();
begin
 if reviewer is null or reviewer in (old.reporter,old.subject)
    or old.decision is not null or new.decision is null
    or not exists(select from expression.moderators where id=reviewer)
    or not exists(select from expression.members where id=reviewer)
 then raise insufficient_privilege; end if;
 new.reviewed_by:=reviewer;
 if new.decision='hide' then
   update expression.posts set hidden=true where id=old.post;
   update expression.comments set hidden=true where id=old.comment_id;
 end if;
 return new;
end $$;
drop trigger review on expression.reports;
create trigger review before update of decision on expression.reports
 for each row execute function expression.review();
alter policy staff on expression.moderators using (
 id=auth.uid() and exists(select from expression.members where id=auth.uid())
);

-- Keep reply paging newest first without scanning moderated rows.
create index visible_thread_order on expression.comments(post,created desc,id desc) where not hidden;
