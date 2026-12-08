-- People's content is for signed-in users only. These tables were readable by anyone with
-- the app's public key (it ships inside the app), so profiles, check-ins, comments and
-- likes could be read without an account. Friendships were already private. The app
-- always signs in first, so nothing in it changes. The catalog (products, brands) stays
-- public.

drop policy "profiles are public" on public.profiles;
create policy "profiles are visible to users" on public.profiles
  for select to authenticated using (true);

drop policy "checkins are public" on public.checkins;
create policy "checkins are visible to users" on public.checkins
  for select to authenticated using (true);

drop policy "comments are public" on public.checkin_comments;
create policy "comments are visible to users" on public.checkin_comments
  for select to authenticated using (true);

drop policy "likes are public" on public.checkin_likes;
create policy "likes are visible to users" on public.checkin_likes
  for select to authenticated using (true);
