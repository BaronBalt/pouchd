-- Safety: terms acceptance, reports to moderators, and blocking other users.
-- App Store guideline 1.2 requires all three for apps with user-generated content.

alter table public.profiles add column terms_accepted_at timestamptz;

-- Reports -------------------------------------------------------------------
-- Users can file reports but never read them. Moderators review them in the dashboard
-- (service role); see "Moderation" in the README.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('checkin', 'comment', 'user')),
  target_id uuid not null,
  reason text not null
    check (reason in ('spam', 'harassment', 'inappropriate', 'sales', 'minor', 'other')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open_idx on public.reports (created_at) where status = 'open';

alter table public.reports enable row level security;

create policy "file reports" on public.reports
  for insert to authenticated with check (
    (select auth.uid()) = reporter_id and status = 'open'
  );

-- Blocks --------------------------------------------------------------------
create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;

-- Only you see whom you have blocked; the blocked person is never told.
create policy "see own blocks" on public.user_blocks
  for select to authenticated using ((select auth.uid()) = blocker_id);
create policy "block others" on public.user_blocks
  for insert to authenticated with check ((select auth.uid()) = blocker_id);
create policy "unblock" on public.user_blocks
  for delete to authenticated using ((select auth.uid()) = blocker_id);

-- True if either person has blocked the other. Security definer so policies can check
-- blocks the caller isn't allowed to read (someone else blocking them).
create function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- Blocking ends any friendship or pending request between the two.
create function public.end_friendship_on_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships
  where (requester_id = new.blocker_id and addressee_id = new.blocked_id)
     or (requester_id = new.blocked_id and addressee_id = new.blocker_id);
  return new;
end;
$$;

create trigger on_user_blocked
  after insert on public.user_blocks
  for each row execute function public.end_friendship_on_block();

-- Blocked people can't send friend requests, comment or like either way.
drop policy "send friend requests" on public.friendships;
create policy "send friend requests" on public.friendships
  for insert to authenticated with check (
    (select auth.uid()) = requester_id
    and status = 'pending'
    and not public.is_blocked_between(requester_id, addressee_id)
  );

drop policy "comment as yourself" on public.checkin_comments;
create policy "comment as yourself" on public.checkin_comments
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and not exists (
      select 1 from public.checkins c
      where c.id = checkin_id and public.is_blocked_between(c.user_id, user_id)
    )
  );

drop policy "like as yourself" on public.checkin_likes;
create policy "like as yourself" on public.checkin_likes
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and not exists (
      select 1 from public.checkins c
      where c.id = checkin_id and public.is_blocked_between(c.user_id, user_id)
    )
  );
