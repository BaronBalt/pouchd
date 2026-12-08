-- Likes and comments on check-ins.

create table public.checkin_likes (
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (checkin_id, user_id)
);
create index checkin_likes_user_idx on public.checkin_likes (user_id);

create table public.checkin_comments (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index checkin_comments_checkin_idx on public.checkin_comments (checkin_id, created_at);
create index checkin_comments_user_idx on public.checkin_comments (user_id);

alter table public.checkin_likes enable row level security;
alter table public.checkin_comments enable row level security;

-- Readable by everyone, like check-ins themselves.
create policy "likes are public" on public.checkin_likes for select using (true);
create policy "like as yourself" on public.checkin_likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "unlike your own likes" on public.checkin_likes
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "comments are public" on public.checkin_comments for select using (true);
create policy "comment as yourself" on public.checkin_comments
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- Comments can't be edited. You can delete your own, and any comment on your check-in.
create policy "delete own or on own checkin" on public.checkin_comments
  for delete to authenticated using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = (select auth.uid())
    )
  );
