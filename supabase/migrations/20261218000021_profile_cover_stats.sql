-- Perfil: avatar com personagens originais / foto própria, capa e estatísticas (XP, assistidos)
alter table public.profiles drop constraint profiles_avatar_format;
alter table public.profiles add constraint profiles_avatar_format check (
  avatar is null or avatar ~ '^([a-z]{2,12}-[a-z]{2,12}|art:[a-z0-9]{2,16}|photo:[0-9a-f-]{36}/avatar-[0-9]{10,14}\.jpg)$');
alter table public.profiles add column cover text;
alter table public.profiles add constraint profiles_cover_format check (
  cover is null or cover ~ '^(grad:[a-z0-9]{2,16}|photo:[0-9a-f-]{36}/cover-[0-9]{10,14}\.jpg)$');
grant update (cover) on public.profiles to authenticated;

-- Fotos do perfil (só JPEG, até 1 MB, cada usuário só mexe na própria pasta)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-media', 'profile-media', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;
create policy "profile_media_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profile_media_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "profile_media_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.my_profile_stats()
returns table (xp int, watched int, movies int, episodes int, animes int)
language sql stable security definer set search_path = '' as $$
  select
    coalesce((select sum(p.points) from public.points_log p where p.user_id = (select auth.uid())), 0)::int,
    (select count(*) from public.watched w where w.user_id = (select auth.uid()))::int,
    (select count(*) from public.watched w join public.titles t on t.id = w.title_id
       where w.user_id = (select auth.uid()) and t.kind = 'movie')::int,
    (select count(*) from public.watched w join public.titles t on t.id = w.title_id
       where w.user_id = (select auth.uid()) and t.kind = 'series')::int,
    (select count(distinct w.title_id) from public.watched w join public.titles t on t.id = w.title_id
       where w.user_id = (select auth.uid()) and t.is_anime)::int
$$;
revoke all on function public.my_profile_stats() from public, anon;
grant execute on function public.my_profile_stats() to authenticated;
