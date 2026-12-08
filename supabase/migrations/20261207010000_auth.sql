-- Sign in with Apple / Google: onboarding flag, names from the provider, account deletion.

alter table public.profiles add column onboarded boolean not null default false;

-- New users get a placeholder username until they pick one in the app,
-- and the name Apple/Google shared (if any) as their display name.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 10),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  );
  return new;
end;
$$;

-- Lets a signed-in user delete their own account (required by the App Store).
-- Superseded by the delete-account Edge Function (see 20261207020000).
-- Cascades to profiles → checkins and follows.
create function public.delete_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
