-- Profiles get a short bio, up to three favourite pouches, and friends can see each
-- other's friends. Products get their rating spread for the chart on the product page.

-- Bio ------------------------------------------------------------------------
alter table public.profiles
  add column bio text check (bio is null or char_length(bio) <= 160);
grant update (bio) on public.profiles to authenticated;

-- Favourites -------------------------------------------------------------------
create table public.profile_favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, position),
  unique (user_id, product_id)
);
create index profile_favorites_product_idx on public.profile_favorites (product_id);

alter table public.profile_favorites enable row level security;
create policy "favorites are visible to users" on public.profile_favorites
  for select to authenticated using (true);
create policy "add own favorites" on public.profile_favorites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "remove own favorites" on public.profile_favorites
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Puts a pouch in one of your slots (null empties it). A pouch already in another
-- slot moves here. Runs as the caller, so the policies above still apply.
create function public.set_favorite(p_position smallint, p_product uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.profile_favorites
  where user_id = auth.uid() and (position = p_position or product_id = p_product);
  if p_product is not null then
    insert into public.profile_favorites (user_id, position, product_id)
    values (auth.uid(), p_position, p_product);
  end if;
end;
$$;
revoke execute on function public.set_favorite(smallint, uuid) from public, anon;
grant execute on function public.set_favorite(smallint, uuid) to authenticated;

-- Friends of friends -------------------------------------------------------------
-- Someone's friends, for yourself and for their friends only. Friendships are otherwise
-- visible only to the two people in them, so this reads them as the definer. People who
-- have blocked you, or whom you have blocked, are left out.
create function public.list_user_friends(p_user uuid)
returns setof public.profiles language sql stable security definer set search_path = '' as $$
  select pr.*
  from public.friendships f
  join public.profiles pr
    on pr.id = case when f.requester_id = p_user then f.addressee_id else f.requester_id end
  where f.status = 'accepted'
    and p_user in (f.requester_id, f.addressee_id)
    and (
      p_user = auth.uid()
      or exists (
        select 1 from public.friendships g
        where g.status = 'accepted'
          and ((g.requester_id = auth.uid() and g.addressee_id = p_user)
            or (g.requester_id = p_user and g.addressee_id = auth.uid()))
      )
    )
    and not public.is_blocked_between(auth.uid(), pr.id)
  order by lower(coalesce(pr.display_name, pr.username));
$$;
revoke execute on function public.list_user_friends(uuid) from public, anon;
grant execute on function public.list_user_friends(uuid) to authenticated;

-- Rating spread --------------------------------------------------------------------
-- How many check-ins gave each rating (0.5 to 5), for the chart on a product page.
create function public.product_rating_counts(p_product uuid)
returns table (rating numeric, count bigint)
language sql stable security invoker set search_path = '' as $$
  select c.rating, count(*)
  from public.checkins c
  where c.product_id = p_product and c.rating is not null
  group by c.rating;
$$;
revoke execute on function public.product_rating_counts(uuid) from public, anon;
grant execute on function public.product_rating_counts(uuid) to authenticated;
