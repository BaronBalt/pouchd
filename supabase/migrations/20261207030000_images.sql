-- Photos on check-ins, profile pictures and banners.
-- Columns hold storage paths ("<user id>/<file>.jpg"); the app builds public URLs from them.
-- The checks pin every path to the owner's own folder, so nobody can point their
-- profile at someone else's file or an outside URL.

alter table public.checkins
  add column photo_path text
  check (photo_path is null or photo_path like user_id::text || '/%');

alter table public.profiles
  add column avatar_path text check (avatar_path is null or avatar_path like id::text || '/%'),
  add column banner_path text check (banner_path is null or banner_path like id::text || '/%');

-- Public read (served by URL), JPEG only, 5 MB max. The app resizes before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('checkin-photos', 'checkin-photos', true, 5242880, array['image/jpeg']),
  ('profile-images', 'profile-images', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- Signed-in users may only write, list and delete inside their own folder.
create policy "read own images" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('checkin-photos', 'profile-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "upload own images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('checkin-photos', 'profile-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "delete own images" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('checkin-photos', 'profile-images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
