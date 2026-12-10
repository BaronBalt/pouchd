-- Replies to comments, and @username mentions in comments and check-in notes.
--
-- Replies are one level deep: a reply to a reply hangs under the same top comment. Deleting a
-- comment deletes its replies.
--
-- Everyone hears about a comment at most once: the check-in's owner gets "commented", the
-- author of the comment being answered gets "replied", and anyone else mentioned gets
-- "mentioned you". Mentioning the owner in a comment on their own check-in therefore only
-- gives them the comment notification.

alter table public.checkin_comments
  add column parent_id uuid references public.checkin_comments (id) on delete cascade;
create index checkin_comments_parent_idx on public.checkin_comments (parent_id);

-- A reply belongs to a comment on the same check-in, and always to a top comment.
create function public.thread_comment_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  parent public.checkin_comments;
begin
  if new.parent_id is null then return new; end if;
  select * into parent from public.checkin_comments where id = new.parent_id;
  if parent.id is null or parent.checkin_id <> new.checkin_id then
    raise exception 'reply to a comment on another check-in' using errcode = '23514';
  end if;
  if parent.parent_id is not null then
    new.parent_id := parent.parent_id;
  end if;
  return new;
end;
$$;
create trigger checkin_comments_thread before insert on public.checkin_comments
  for each row execute function public.thread_comment_reply();

-- Usernames mentioned in a text as @username (same rule as profiles.username), at most 10.
-- An @ right after a letter or digit, as in an email address, is no mention.
create function public.mentioned_user_ids(body text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id
  from (
    select distinct lower(m[1]) as username
    from regexp_matches(coalesce(body, ''), '(?:^|[^A-Za-z0-9_])@([A-Za-z0-9_]{3,24})', 'g') as m
    limit 10
  ) u
  join public.profiles p on p.username = u.username and p.onboarded;
$$;

-- One mention notification per person per check-in note or comment, even across edits.
create unique index notifications_mention_once_idx
  on public.notifications (recipient_id, checkin_id, comment_id) nulls not distinct
  where kind = 'mention';

-- Replaces the version from the notifications migration: owner, replied-to author, mentions.
create or replace function public.notify_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  parent_author uuid;
  notified uuid[] := array[new.user_id];
begin
  select user_id into owner from public.checkins where id = new.checkin_id;
  if owner is not null and not owner = any (notified)
     and not public.is_blocked_between(owner, new.user_id) then
    insert into public.notifications (recipient_id, actor_id, kind, checkin_id, comment_id)
    values (owner, new.user_id, 'comment', new.checkin_id, new.id);
  end if;
  if owner is not null then notified := notified || owner; end if;

  if new.parent_id is not null then
    select user_id into parent_author from public.checkin_comments where id = new.parent_id;
    if parent_author is not null and not parent_author = any (notified)
       and not public.is_blocked_between(parent_author, new.user_id) then
      insert into public.notifications (recipient_id, actor_id, kind, checkin_id, comment_id)
      values (parent_author, new.user_id, 'comment_reply', new.checkin_id, new.id);
    end if;
    if parent_author is not null then notified := notified || parent_author; end if;
  end if;

  insert into public.notifications (recipient_id, actor_id, kind, checkin_id, comment_id)
  select m, new.user_id, 'mention', new.checkin_id, new.id
  from public.mentioned_user_ids(new.body) m
  where not m = any (notified)
    and not public.is_blocked_between(m, new.user_id)
  on conflict do nothing;
  return new;
end;
$$;

-- Mentions in a check-in's note, when it's posted and when an edit adds someone.
create function public.notify_checkin_mentions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.note is not distinct from old.note then return new; end if;
  -- The app shows no snus, so nobody is pointed at a snus check-in.
  if (select type from public.products where id = new.product_id) = 'snus' then
    return new;
  end if;
  insert into public.notifications (recipient_id, actor_id, kind, checkin_id)
  select m, new.user_id, 'mention', new.id
  from public.mentioned_user_ids(new.note) m
  where m <> new.user_id
    and not public.is_blocked_between(m, new.user_id)
    -- A friend who also gets "checked in" for this check-in needs no second notification.
    and not exists (
      select 1 from public.notifications n
      where n.recipient_id = m and n.checkin_id = new.id and n.kind = 'friend_checkin'
    )
  on conflict do nothing;
  return new;
end;
$$;
-- Named so it runs after checkins_notify_friends (triggers fire in name order).
create trigger checkins_notify_mentions after insert or update of note on public.checkins
  for each row execute function public.notify_checkin_mentions();

-- Mentions can be pushed or not, like the other kinds. Replies count as comments.
alter table public.notification_settings
  add column mentions boolean not null default true;

create or replace function public.notification_text(n public.notifications, lang text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  who text;
  product text;
  comment_body text;
begin
  select coalesce(display_name, username) into who from public.profiles where id = n.actor_id;
  if n.checkin_id is not null then
    select p.brand || ' ' || p.name into product
    from public.checkins c join public.products p on p.id = c.product_id
    where c.id = n.checkin_id;
  end if;
  if n.comment_id is not null then
    select left(body, 120) into comment_body from public.checkin_comments where id = n.comment_id;
  end if;
  return case n.kind
    when 'friend_request' then
      case lang when 'sv' then who || ' vill bli din vän' else who || ' wants to be your friend' end
    when 'friend_accepted' then
      case lang when 'sv' then who || ' accepterade din vänförfrågan'
        else who || ' accepted your friend request' end
    when 'comment' then
      case lang when 'sv' then who || ' kommenterade din incheckning: ' || comment_body
        else who || ' commented on your check-in: ' || comment_body end
    when 'comment_reply' then
      case lang when 'sv' then who || ' svarade på din kommentar: ' || comment_body
        else who || ' replied to your comment: ' || comment_body end
    when 'mention' then
      case
        when n.comment_id is not null then
          case lang when 'sv' then who || ' nämnde dig i en kommentar: ' || comment_body
            else who || ' mentioned you in a comment: ' || comment_body end
        else
          case lang when 'sv' then who || ' taggade dig i en incheckning av ' || product
            else who || ' tagged you in a check-in of ' || product end
      end
    when 'like' then
      case lang when 'sv' then who || ' gillade din incheckning av ' || product
        else who || ' liked your check-in of ' || product end
    when 'friend_checkin' then
      case lang when 'sv' then who || ' checkade in ' || product
        else who || ' checked in ' || product end
  end;
end;
$$;

create or replace function public.send_push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted boolean;
  messages jsonb;
begin
  select case new.kind
      when 'friend_request' then s.friend_requests
      when 'friend_accepted' then s.friend_requests
      when 'comment' then s.comments
      when 'comment_reply' then s.comments
      when 'mention' then s.mentions
      when 'like' then s.likes
      when 'friend_checkin' then s.friend_checkins
    end
  into wanted
  from public.notification_settings s where s.user_id = new.recipient_id;
  if wanted is false then return new; end if;

  select jsonb_agg(jsonb_build_object(
      'to', t.token,
      'body', public.notification_text(new, t.language),
      'sound', 'default',
      'data', jsonb_build_object('url', public.notification_url(new), 'id', new.id)
    ))
  into messages
  from public.push_tokens t where t.user_id = new.recipient_id;
  if messages is null then return new; end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
  return new;
end;
$$;

-- The friends whose check-ins you hear about, for the list in Settings.
create function public.list_checkin_alerts()
returns setof public.profiles language sql stable security invoker set search_path = '' as $$
  select p.*
  from public.checkin_alerts a
  join public.profiles p on p.id = a.target_id
  where a.subscriber_id = (select auth.uid())
  order by lower(coalesce(p.display_name, p.username));
$$;

revoke execute on function public.thread_comment_reply() from public, anon, authenticated;
revoke execute on function public.mentioned_user_ids(text) from public, anon, authenticated;
revoke execute on function public.notify_comment() from public, anon, authenticated;
revoke execute on function public.notify_checkin_mentions() from public, anon, authenticated;
revoke execute on function public.notification_text(public.notifications, text) from public, anon, authenticated;
revoke execute on function public.send_push_notification() from public, anon, authenticated;
revoke execute on function public.list_checkin_alerts() from public, anon;
grant execute on function public.list_checkin_alerts() to authenticated;
