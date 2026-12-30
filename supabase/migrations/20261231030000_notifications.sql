-- Transactional, recipient-scoped activity. No stored post text or profile details.
create table expression.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references expression.members(id) on delete cascade,
  actor uuid not null references expression.members(id) on delete cascade,
  kind text not null check (kind in ('follow', 'heart', 'comment')),
  post_id uuid references expression.posts(id) on delete cascade,
  comment_id uuid references expression.comments(id) on delete cascade,
  created timestamptz(3) not null default clock_timestamp(),
  read boolean not null default false,
  check (recipient <> actor),
  check ((kind = 'follow' and post_id is null and comment_id is null)
    or (kind = 'heart' and post_id is not null and comment_id is null)
    or (kind = 'comment' and post_id is not null and comment_id is not null)),
  unique nulls not distinct (recipient, actor, kind, post_id, comment_id)
);
create index notification_inbox on expression.notifications(recipient, read, created desc, id desc);
create index notification_unread on expression.notifications(recipient, created desc, id desc) where not read;
create index notification_actor on expression.notifications(actor);
create index notification_post on expression.notifications(post_id) where post_id is not null;
create index notification_comment on expression.notifications(comment_id) where comment_id is not null;

-- Recheck current actor eligibility. Definer is needed for the reverse follow
-- and community membership checks; this predicate can inspect only the caller's own row.
create function expression.notification_visible(notification_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from expression.notifications n
    where n.id = $1 and n.recipient = auth.uid() and expression.allowed(n.actor)
      and (
        (n.kind = 'follow' and exists (
          select from expression.follows f where f.owner = n.actor and f.target = n.recipient
        ))
        or (n.kind in ('heart','comment') and exists (
          select from expression.posts p
          where p.id = n.post_id and p.author = n.recipient and not p.hidden
            and (p.audience = 'members' or (p.audience = 'mutuals' and expression.mutual(n.actor)))
            and (
              p.destination is null or p.destination = 'feed' or exists (
                select from expression.community_joins writer
                join expression.community_joins reader on reader.topic = writer.topic
                where writer.owner = n.recipient and reader.owner = n.actor
                  and writer.topic = p.destination and writer.joined_at < p.created
              )
            )
            and (
              (n.kind = 'heart' and exists (select from expression.hearts h where h.post = p.id and h.author = n.actor))
              or (n.kind = 'comment' and exists (
                select from expression.comments c
                where c.id = n.comment_id and c.post = p.id and c.author = n.actor and not c.hidden
              ))
            )
        ))
      )
  )
$$;
revoke all on function expression.notification_visible(uuid) from public, anon, authenticated;
grant execute on function expression.notification_visible(uuid) to authenticated;

alter table expression.notifications enable row level security;
revoke all on expression.notifications from public, anon, authenticated;
grant select, update(read) on expression.notifications to authenticated;
create policy own_visible_notifications on expression.notifications for select to authenticated
  using (recipient = (select auth.uid()) and expression.notification_visible(id));
create policy read_own_notifications on expression.notifications for update to authenticated
  using (recipient = (select auth.uid()) and expression.notification_visible(id))
  with check (recipient = (select auth.uid()) and expression.notification_visible(id) and read);

-- These triggers run in the original action transaction, and no browser can forge
-- or directly insert notifications. Existing feed RLS authorizes the source row.
create function expression.record_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare receiver uuid; sender uuid; post uuid; reply uuid; event_kind text;
begin
  if tg_table_name = 'follows' then
    receiver := new.target; sender := new.owner; event_kind := 'follow';
  else
    post := new.post; sender := new.author;
    select p.author into receiver from expression.posts p where p.id = post and not p.hidden and p.audience <> 'private';
    if tg_table_name = 'hearts' then event_kind := 'heart';
    else event_kind := 'comment'; reply := new.id; end if;
  end if;
  if receiver is not null and receiver <> sender then
    insert into expression.notifications(recipient, actor, kind, post_id, comment_id)
      values (receiver, sender, event_kind, post, reply) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger notify_follow after insert on expression.follows for each row execute function expression.record_notification();
create trigger notify_heart after insert on expression.hearts for each row execute function expression.record_notification();
create trigger notify_comment after insert on expression.comments for each row execute function expression.record_notification();

create function expression.remove_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'follows' then
    delete from expression.notifications where kind = 'follow' and actor = old.owner and recipient = old.target;
  elsif tg_table_name = 'hearts' then
    delete from expression.notifications where kind = 'heart' and actor = old.author and post_id = old.post;
  else
    delete from expression.notifications
      where (actor = new.owner and recipient = new.target) or (actor = new.target and recipient = new.owner);
    return new;
  end if;
  return old;
end $$;
create trigger unnotify_follow after delete on expression.follows for each row execute function expression.remove_notification();
create trigger unnotify_heart after delete on expression.hearts for each row execute function expression.remove_notification();
create trigger unnotify_block after insert on expression.blocks for each row execute function expression.remove_notification();
revoke all on function expression.record_notification(), expression.remove_notification() from public, anon, authenticated;
