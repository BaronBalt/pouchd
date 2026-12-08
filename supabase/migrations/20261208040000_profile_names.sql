-- Real names: users give a first and last name, but others only ever see "Ella P.".
--
-- The full name lives in profile_names, which only its owner can read. A trigger writes
-- the short form to profiles.display_name, and users can no longer write display_name
-- themselves, so it always follows the "First L." rule.

create table public.profile_names (
  id uuid primary key references public.profiles (id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 40),
  last_name text not null default '' check (char_length(btrim(last_name)) <= 40),
  updated_at timestamptz not null default now()
);

alter table public.profile_names enable row level security;

create policy "read own names" on public.profile_names
  for select to authenticated using ((select auth.uid()) = id);
create policy "add own names" on public.profile_names
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "change own names" on public.profile_names
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- "Ella P." (same rule as shortName in src/data/types.ts).
create function public.short_name(first_name text, last_name text)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(btrim(first_name), '\s+', ' ', 'g'))
    || case when btrim(last_name) = '' then ''
            else ' ' || upper(left(btrim(last_name), 1)) || '.' end;
$$;

create function public.sync_display_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  update public.profiles
  set display_name = public.short_name(new.first_name, new.last_name)
  where id = new.id;
  return new;
end;
$$;

create trigger profile_names_sync
  before insert or update on public.profile_names
  for each row execute function public.sync_display_name();

-- display_name is now written only by the trigger above.
revoke update on public.profiles from anon, authenticated;
grant update (username, onboarded, terms_accepted_at, avatar_path, banner_path)
  on public.profiles to authenticated;

-- New accounts: a name from Google (or another provider) goes into profile_names, so the
-- public profile shows "First L." from the start instead of the full name.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  full_name text := btrim(coalesce(
    new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''));
  first_name text := btrim(coalesce(new.raw_user_meta_data ->> 'given_name', ''));
  last_name text := btrim(coalesce(new.raw_user_meta_data ->> 'family_name', ''));
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, 'user_' || substr(replace(new.id::text, '-', ''), 1, 10), null);

  if first_name = '' and full_name <> '' then
    first_name := split_part(full_name, ' ', 1);
    last_name := btrim(substr(full_name, char_length(first_name) + 1));
  end if;
  if first_name <> '' then
    insert into public.profile_names (id, first_name, last_name)
    values (new.id, left(first_name, 40), left(last_name, 40));
  end if;
  return new;
end;
$$;

-- Existing accounts: split the name they already have, so they show as "First L." too.
insert into public.profile_names (id, first_name, last_name)
select
  id,
  left(split_part(btrim(display_name), ' ', 1), 40),
  left(btrim(substr(btrim(display_name), char_length(split_part(btrim(display_name), ' ', 1)) + 1)), 40)
from public.profiles
where display_name is not null and btrim(display_name) <> ''
on conflict (id) do nothing;
