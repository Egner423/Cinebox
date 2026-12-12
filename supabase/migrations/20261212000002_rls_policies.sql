-- CINEBOX: segurança em nível de linha (RLS)

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.titles enable row level security;
alter table public.title_categories enable row level security;
alter table public.seasons enable row level security;
alter table public.episodes enable row level security;
alter table public.video_sources enable row level security;
alter table public.my_list enable row level security;
alter table public.watch_history enable row level security;

-- Defesa extra: visitantes anônimos nunca escrevem
revoke insert, update, delete, truncate on all tables in schema public from anon;

-- PROFILES: cada um vê e edita o próprio perfil (somente o nome). Admin vê todos.
-- O campo "role" nunca pode ser alterado pela API.
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- CATEGORIES: todos leem, só admin escreve
create policy "categories_select_all" on public.categories
  for select to anon, authenticated using (true);
create policy "categories_admin_insert" on public.categories
  for insert to authenticated with check ((select private.is_admin()));
create policy "categories_admin_update" on public.categories
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "categories_admin_delete" on public.categories
  for delete to authenticated using ((select private.is_admin()));

-- TITLES: todos leem os publicados, admin vê rascunhos e escreve
create policy "titles_select_published_or_admin" on public.titles
  for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy "titles_admin_insert" on public.titles
  for insert to authenticated with check ((select private.is_admin()));
create policy "titles_admin_update" on public.titles
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "titles_admin_delete" on public.titles
  for delete to authenticated using ((select private.is_admin()));

-- TITLE_CATEGORIES: visível se o título for visível (a RLS de titles já filtra)
create policy "title_categories_select" on public.title_categories
  for select to anon, authenticated
  using (exists (select 1 from public.titles t where t.id = title_categories.title_id));
create policy "title_categories_admin_insert" on public.title_categories
  for insert to authenticated with check ((select private.is_admin()));
create policy "title_categories_admin_update" on public.title_categories
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "title_categories_admin_delete" on public.title_categories
  for delete to authenticated using ((select private.is_admin()));

-- SEASONS
create policy "seasons_select" on public.seasons
  for select to anon, authenticated
  using (exists (select 1 from public.titles t where t.id = seasons.title_id));
create policy "seasons_admin_insert" on public.seasons
  for insert to authenticated with check ((select private.is_admin()));
create policy "seasons_admin_update" on public.seasons
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "seasons_admin_delete" on public.seasons
  for delete to authenticated using ((select private.is_admin()));

-- EPISODES
create policy "episodes_select" on public.episodes
  for select to anon, authenticated
  using (exists (select 1 from public.seasons s where s.id = episodes.season_id));
create policy "episodes_admin_insert" on public.episodes
  for insert to authenticated with check ((select private.is_admin()));
create policy "episodes_admin_update" on public.episodes
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "episodes_admin_delete" on public.episodes
  for delete to authenticated using ((select private.is_admin()));

-- VIDEO_SOURCES: somente usuários logados, e só de títulos visíveis
create policy "video_sources_select_authenticated" on public.video_sources
  for select to authenticated
  using (
    exists (select 1 from public.titles t where t.id = video_sources.title_id)
    or exists (select 1 from public.episodes e where e.id = video_sources.episode_id)
  );
create policy "video_sources_admin_insert" on public.video_sources
  for insert to authenticated with check ((select private.is_admin()));
create policy "video_sources_admin_update" on public.video_sources
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "video_sources_admin_delete" on public.video_sources
  for delete to authenticated using ((select private.is_admin()));

-- MY_LIST: privada de cada usuário
create policy "my_list_select_own" on public.my_list
  for select to authenticated using (user_id = (select auth.uid()));
create policy "my_list_insert_own" on public.my_list
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "my_list_delete_own" on public.my_list
  for delete to authenticated using (user_id = (select auth.uid()));

-- WATCH_HISTORY: privado de cada usuário
create policy "watch_history_select_own" on public.watch_history
  for select to authenticated using (user_id = (select auth.uid()));
create policy "watch_history_insert_own" on public.watch_history
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "watch_history_update_own" on public.watch_history
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "watch_history_delete_own" on public.watch_history
  for delete to authenticated using (user_id = (select auth.uid()));
