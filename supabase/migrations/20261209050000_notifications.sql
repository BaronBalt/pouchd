-- Notifications: friend requests, accepted requests, comments, likes, and check-ins from
-- friends you've asked to hear about. Each event becomes a row (the in-app list) and,
-- unless the recipient turned that kind off, a push notification through Expo's push
-- service. Everything is written by triggers; users only read and mark their own.

create extension if not exists pg_net with schema extensions;

create type public.notification_kind as enum (
  'friend_request', 'friend_accepted', 'comment', 'like', 'friend_checkin'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  checkin_id uuid references public.checkins (id) on delete cascade,
  comment_id uuid references public.checkin_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_actor_idx on public.notifications (actor_id);
-- Liking, unliking and liking again notifies once.
create unique index notifications_like_once_idx on public.notifications (recipient_id, actor_id, checkin_id)
  where kind = 'like';

alter table public.notifications enable row level security;
create policy "see own notifications" on public.notifications
  for select to authenticated using ((select auth.uid()) = recipient_id);
create policy "mark own notifications read" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Which kinds reach you as push notifications. No row means everything is on.
create table public.notification_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  friend_requests boolean not null default true,
  comments boolean not null default true,
  likes boolean not null default true,
  friend_checkins boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy "own notification settings" on public.notification_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- "Tell me when this friend checks in", set from the friend's profile. Friends only.
create table public.checkin_alerts (
  subscriber_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (subscriber_id, target_id),
  check (subscriber_id <> target_id)
);
create index checkin_alerts_target_idx on public.checkin_alerts (target_id);
alter table public.checkin_alerts enable row level security;
create policy "see own checkin alerts" on public.checkin_alerts
  for select to authenticated using ((select auth.uid()) = subscriber_id);
create policy "alert on friends" on public.checkin_alerts
  for insert to authenticated with check (
    (select auth.uid()) = subscriber_id
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = subscriber_id and f.addressee_id = target_id)
          or (f.requester_id = target_id and f.addressee_id = subscriber_id))
    )
  );
create policy "remove own checkin alerts" on public.checkin_alerts
  for delete to authenticated using ((select auth.uid()) = subscriber_id);

-- Expo push tokens, one per device. Only reached through the two functions below, so a
-- phone that changes account moves its token to the new account.
create table public.push_tokens (
  token text primary key check (token ~ '^(Exponent|Expo)PushToken\[.+\]$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  language text not null default 'en' check (language in ('en', 'sv')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create function public.register_push_token(p_token text, p_language text)
returns void language sql security definer set search_path = '' as $$
  insert into public.push_tokens (token, user_id, language)
  values (p_token, auth.uid(), case when p_language = 'sv' then 'sv' else 'en' end)
  on conflict (token) do update
    set user_id = excluded.user_id, language = excluded.language, updated_at = now();
$$;
create function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;
revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- Sending ---------------------------------------------------------------------

-- The push text for one notification, in the recipient's language.
create function public.notification_text(n public.notifications, lang text)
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
    when 'like' then
      case lang when 'sv' then who || ' gillade din incheckning av ' || product
        else who || ' liked your check-in of ' || product end
    when 'friend_checkin' then
      case lang when 'sv' then who || ' checkade in ' || product
        else who || ' checked in ' || product end
  end;
end;
$$;

-- Where tapping the notification leads in the app.
create function public.notification_url(n public.notifications)
returns text language sql immutable set search_path = '' as $$
  select case
    when n.kind = 'friend_request' then '/friends'
    when n.kind = 'friend_accepted' then '/user/' || n.actor_id
    else '/check-in/' || n.checkin_id
  end;
$$;

create function public.send_push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted boolean;
  messages jsonb;
begin
  select case new.kind
      when 'friend_request' then s.friend_requests
      when 'friend_accepted' then s.friend_requests
      when 'comment' then s.comments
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

  -- Asynchronous: the request goes out after the transaction commits and never blocks it.
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := messages,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
  return new;
end;
$$;
create trigger notifications_send_push after insert on public.notifications
  for each row execute function public.send_push_notification();

-- Events ----------------------------------------------------------------------

create function public.notify_friendship()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into public.notifications (recipient_id, actor_id, kind)
    values (new.addressee_id, new.requester_id, 'friend_request');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    -- The request is answered; the requester hears it was accepted.
    delete from public.notifications
    where kind = 'friend_request' and recipient_id = new.addressee_id and actor_id = new.requester_id;
    insert into public.notifications (recipient_id, actor_id, kind)
    values (new.requester_id, new.addressee_id, 'friend_accepted');
  end if;
  return new;
end;
$$;
create trigger friendships_notify after insert or update of status on public.friendships
  for each row execute function public.notify_friendship();

-- Cancelling, declining or unfriending clears the request and any check-in alerts.
create function public.clean_up_friendship()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications
  where kind = 'friend_request'
    and ((recipient_id = old.addressee_id and actor_id = old.requester_id)
      or (recipient_id = old.requester_id and actor_id = old.addressee_id));
  delete from public.checkin_alerts
  where (subscriber_id = old.requester_id and target_id = old.addressee_id)
     or (subscriber_id = old.addressee_id and target_id = old.requester_id);
  return old;
end;
$$;
create trigger friendships_clean_up after delete on public.friendships
  for each row execute function public.clean_up_friendship();

create function public.notify_like()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
begin
  select user_id into owner from public.checkins where id = new.checkin_id;
  if owner is not null and owner <> new.user_id
     and not public.is_blocked_between(owner, new.user_id) then
    insert into public.notifications (recipient_id, actor_id, kind, checkin_id)
    values (owner, new.user_id, 'like', new.checkin_id)
    on conflict (recipient_id, actor_id, checkin_id) where kind = 'like' do nothing;
  end if;
  return new;
end;
$$;
-- Unliking keeps the notification, so liking again doesn't send a second push.
create trigger checkin_likes_notify after insert on public.checkin_likes
  for each row execute function public.notify_like();

create function public.notify_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
begin
  select user_id into owner from public.checkins where id = new.checkin_id;
  if owner is not null and owner <> new.user_id
     and not public.is_blocked_between(owner, new.user_id) then
    insert into public.notifications (recipient_id, actor_id, kind, checkin_id, comment_id)
    values (owner, new.user_id, 'comment', new.checkin_id, new.id);
  end if;
  return new;
end;
$$;
create trigger checkin_comments_notify after insert on public.checkin_comments
  for each row execute function public.notify_comment();

create function public.notify_friend_checkin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The app shows no snus, so nobody is told about a snus check-in either.
  if (select type from public.products where id = new.product_id) = 'snus' then
    return new;
  end if;
  insert into public.notifications (recipient_id, actor_id, kind, checkin_id)
  select a.subscriber_id, new.user_id, 'friend_checkin', new.id
  from public.checkin_alerts a
  where a.target_id = new.user_id
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = a.subscriber_id and f.addressee_id = new.user_id)
          or (f.requester_id = new.user_id and f.addressee_id = a.subscriber_id))
    )
    and not public.is_blocked_between(a.subscriber_id, new.user_id);
  return new;
end;
$$;
create trigger checkins_notify_friends after insert on public.checkins
  for each row execute function public.notify_friend_checkin();

-- Blocking ends the friendship (and so the alerts); it also clears what the blocked
-- person caused in the blocker's list.
create function public.clean_up_notifications_on_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notifications
  where (recipient_id = new.blocker_id and actor_id = new.blocked_id)
     or (recipient_id = new.blocked_id and actor_id = new.blocker_id);
  return new;
end;
$$;
create trigger user_blocks_clean_up_notifications after insert on public.user_blocks
  for each row execute function public.clean_up_notifications_on_block();

-- None of these are for calling through the API.
revoke execute on function public.notification_text(public.notifications, text) from public, anon, authenticated;
revoke execute on function public.notification_url(public.notifications) from public, anon, authenticated;
revoke execute on function public.send_push_notification() from public, anon, authenticated;
revoke execute on function public.notify_friendship() from public, anon, authenticated;
revoke execute on function public.clean_up_friendship() from public, anon, authenticated;
revoke execute on function public.notify_like() from public, anon, authenticated;
revoke execute on function public.notify_comment() from public, anon, authenticated;
revoke execute on function public.notify_friend_checkin() from public, anon, authenticated;
revoke execute on function public.clean_up_notifications_on_block() from public, anon, authenticated;
