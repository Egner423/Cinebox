-- Coleções de filmes (ex.: Vingadores 1, 2, 3 e 4), na ordem escolhida pelo admin.
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.collections enable row level security;
create policy "collections_select_all" on public.collections
  for select to anon, authenticated using (true);
create policy "collections_admin_insert" on public.collections
  for insert to authenticated with check ((select private.is_admin()));
create policy "collections_admin_update" on public.collections
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "collections_admin_delete" on public.collections
  for delete to authenticated using ((select private.is_admin()));

alter table public.titles
  add column collection_id uuid references public.collections(id) on delete set null,
  add column collection_order int not null default 0;
create index titles_collection_idx on public.titles (collection_id, collection_order);
