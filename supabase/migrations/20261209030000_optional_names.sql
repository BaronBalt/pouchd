-- First and last name are optional, and the display name is the user's own choice.
--
-- Filling in your names still sets the display name to "First L." as a starting point,
-- but you can change it to anything afterwards. Changing your names later only updates
-- the display name if you haven't picked your own. With no display name at all, the app
-- shows the username.

alter table public.profile_names drop constraint profile_names_first_name_check;
alter table public.profile_names alter column first_name set default '';
alter table public.profile_names
  add constraint profile_names_first_name_check check (char_length(btrim(first_name)) <= 40);

-- "Ella P.", "Ella", or '' with no first name (a lone initial says nothing).
create or replace function public.short_name(first_name text, last_name text)
returns text language sql immutable set search_path = '' as $$
  select case
    when btrim(first_name) = '' then ''
    else btrim(regexp_replace(btrim(first_name), '\s+', ' ', 'g'))
      || case when btrim(last_name) = '' then ''
              else ' ' || upper(left(btrim(last_name), 1)) || '.' end
  end;
$$;

create or replace function public.sync_display_name()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  current_name text;
  previous_auto text;
begin
  new.updated_at := now();
  select display_name into current_name from public.profiles where id = new.id;
  if tg_op = 'UPDATE' then
    previous_auto := public.short_name(old.first_name, old.last_name);
  end if;
  -- Only a display name that still follows the names is replaced; a chosen one stays.
  if current_name is null or btrim(current_name) = '' or current_name = previous_auto then
    update public.profiles
    set display_name = nullif(public.short_name(new.first_name, new.last_name), '')
    where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_display_name() from public, anon, authenticated;

-- Users write their own display name now (null falls back to the username in the app).
alter table public.profiles
  add constraint profiles_display_name_check
  check (display_name is null or char_length(btrim(display_name)) between 1 and 50);
grant update (display_name) on public.profiles to authenticated;
