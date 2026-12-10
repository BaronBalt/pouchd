-- Pouchd Plus: a subscription that unlocks five favourites, banner colours, unlimited
-- lists, statistics and taste match. Statistics, taste match and log filters are worked
-- out in the app from check-ins the user can already read; the database enforces the
-- perks that are stored (favourites, lists, banner colour).

-- Who has Plus ---------------------------------------------------------------------
-- Set only by the server (the store's webhook, with the service role), never by users.
alter table public.profiles add column premium_until timestamptz;

create function public.is_premium(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select premium_until > now() from public.profiles where id = p_user), false);
$$;
revoke execute on function public.is_premium(uuid) from public, anon;
grant execute on function public.is_premium(uuid) to authenticated;

-- Banner colour, shown when there is no banner picture ------------------------------
alter table public.profiles
  add column banner_color text check (banner_color is null or banner_color ~ '^#[0-9A-F]{6}$');
grant update (banner_color) on public.profiles to authenticated;

create function public.require_premium_banner_color()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.banner_color is not null
     and new.banner_color is distinct from old.banner_color
     and not public.is_premium(new.id) then
    raise exception 'Pouchd Plus is needed for a banner colour' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_banner_color_premium
  before update of banner_color on public.profiles
  for each row execute function public.require_premium_banner_color();

-- Five favourites with Plus -------------------------------------------------------
alter table public.profile_favorites drop constraint profile_favorites_position_check;
alter table public.profile_favorites
  add constraint profile_favorites_position_check check (position between 1 and 5);
drop policy "add own favorites" on public.profile_favorites;
create policy "add own favorites" on public.profile_favorites
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (position <= 3 or public.is_premium(user_id))
  );

-- Lists ("Want to try", "Best mint" …) ----------------------------------------------
-- One list for everyone, as many as you like with Plus.
create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create index lists_user_idx on public.lists (user_id, created_at);

create table public.list_items (
  list_id uuid not null references public.lists (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, product_id)
);
create index list_items_product_idx on public.list_items (product_id);

alter table public.lists enable row level security;
create policy "lists are visible to users" on public.lists
  for select to authenticated using (true);
create policy "create own lists" on public.lists
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      public.is_premium(user_id)
      or not exists (select 1 from public.lists l where l.user_id = (select auth.uid()))
    )
  );
create policy "rename own lists" on public.lists
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own lists" on public.lists
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke update on public.lists from anon, authenticated;
grant update (name) on public.lists to authenticated;

alter table public.list_items enable row level security;
create policy "list items are visible to users" on public.list_items
  for select to authenticated using (true);
create policy "add to own lists" on public.list_items
  for insert to authenticated
  with check (
    exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid()))
    and (select count(*) from public.list_items i where i.list_id = list_items.list_id) < 200
  );
create policy "remove from own lists" on public.list_items
  for delete to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
