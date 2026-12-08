-- Pouchd initial schema: catalog, profiles, check-ins, follows.

create type pouch_type as enum ('snus', 'nicotine', 'caffeine');
create type pouch_format as enum ('mini', 'slim', 'original', 'large');
create type pouch_flavor as enum (
  'mint', 'fruit', 'berry', 'citrus', 'tobacco', 'coffee', 'licorice', 'spicy', 'other'
);

-- Catalog ------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  name text not null,
  type pouch_type not null,
  format pouch_format not null default 'slim',
  strength_mg numeric(5, 1) not null check (strength_mg >= 0),
  flavor pouch_flavor not null default 'other',
  description_en text,
  description_sv text,
  image_url text,
  created_at timestamptz not null default now(),
  unique (brand, name, strength_mg)
);
create index products_search_idx on public.products using gin (
  to_tsvector('simple', brand || ' ' || name)
);

-- Profiles (one per auth user, created by trigger) ---------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, 'user_' || substr(replace(new.id::text, '-', ''), 1, 10), null);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Check-ins ----------------------------------------------------------------
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  rating numeric(2, 1) check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index checkins_created_idx on public.checkins (created_at desc);
create index checkins_product_idx on public.checkins (product_id, created_at desc);
create index checkins_user_idx on public.checkins (user_id, created_at desc);

-- Follows (for the friends feed) ------------------------------------------
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

-- Aggregated ratings ---------------------------------------------------------
create view public.products_with_stats with (security_invoker = true) as
select
  p.*,
  round(avg(c.rating), 2) as avg_rating,
  count(c.rating) as rating_count
from public.products p
left join public.checkins c on c.product_id = p.id
group by p.id;

-- Row level security ---------------------------------------------------------
alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.checkins enable row level security;
alter table public.follows enable row level security;

-- Catalog is readable by everyone; edits happen via the dashboard / service role.
create policy "products are public" on public.products for select using (true);

create policy "profiles are public" on public.profiles for select using (true);
create policy "update own profile" on public.profiles
  for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "checkins are public" on public.checkins for select using (true);
create policy "insert own checkins" on public.checkins
  for insert with check ((select auth.uid()) = user_id);
create policy "update own checkins" on public.checkins
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own checkins" on public.checkins
  for delete using ((select auth.uid()) = user_id);

create policy "follows are public" on public.follows for select using (true);
create policy "manage own follows" on public.follows
  for all using ((select auth.uid()) = follower_id) with check ((select auth.uid()) = follower_id);
