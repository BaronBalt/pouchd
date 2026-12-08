-- Friends: one person asks, the other accepts. Replaces the unused one-way follows table.

drop table if exists public.follows;

create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- One row per pair, whichever way round it was asked.
create unique index friendships_pair_idx on public.friendships (
  least(requester_id, addressee_id), greatest(requester_id, addressee_id)
);
create index friendships_addressee_idx on public.friendships (addressee_id, status);

alter table public.friendships enable row level security;

-- Only the two people involved can see a friendship or a request.
create policy "see own friendships" on public.friendships
  for select to authenticated using (
    (select auth.uid()) in (requester_id, addressee_id)
  );

-- You can only ask on your own behalf, and a new request always starts as pending.
create policy "send friend requests" on public.friendships
  for insert to authenticated with check (
    (select auth.uid()) = requester_id and status = 'pending'
  );

-- Only the person who was asked can accept.
create policy "accept friend requests" on public.friendships
  for update to authenticated
  using ((select auth.uid()) = addressee_id)
  with check ((select auth.uid()) = addressee_id and status = 'accepted');
-- ...and accepting may change nothing but the status.
revoke update on public.friendships from anon, authenticated;
grant update (status) on public.friendships to authenticated;

-- Either side can unfriend, cancel or decline.
create policy "remove friendships" on public.friendships
  for delete to authenticated using (
    (select auth.uid()) in (requester_id, addressee_id)
  );
