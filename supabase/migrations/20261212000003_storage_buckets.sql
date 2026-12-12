-- CINEBOX: buckets de imagens (capas e banners)
-- Leitura pública pela URL; envio, troca e exclusão apenas para administradores.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('posters', 'posters', true, 5242880,  array['image/jpeg', 'image/png', 'image/webp']),
  ('banners', 'banners', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "admin_select_cinebox_images" on storage.objects
  for select to authenticated
  using (bucket_id in ('posters', 'banners') and (select private.is_admin()));

create policy "admin_insert_cinebox_images" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('posters', 'banners') and (select private.is_admin()));

create policy "admin_update_cinebox_images" on storage.objects
  for update to authenticated
  using (bucket_id in ('posters', 'banners') and (select private.is_admin()))
  with check (bucket_id in ('posters', 'banners') and (select private.is_admin()));

create policy "admin_delete_cinebox_images" on storage.objects
  for delete to authenticated
  using (bucket_id in ('posters', 'banners') and (select private.is_admin()));
