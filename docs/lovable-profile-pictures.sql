-- Apply through Lovable Cloud (Project rules: do not edit drizzle/ or supabase/migrations/).
-- Creates a public bucket for profile pictures. Customers can only upload or delete
-- files inside their own folder ({userId}/...). Profile picture URLs are saved in the
-- signed-in user's auth metadata (avatar_url).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-pictures',
  'profile-pictures',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload own profile picture" on storage.objects;
create policy "upload own profile picture" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'profile-pictures'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "read profile pictures" on storage.objects;
create policy "read profile pictures" on storage.objects
for select
using (bucket_id = 'profile-pictures');

drop policy if exists "delete own profile picture" on storage.objects;
create policy "delete own profile picture" on storage.objects
for delete to authenticated
using (
  bucket_id = 'profile-pictures'
  and (storage.foldername(name))[1] = auth.uid()::text
);
