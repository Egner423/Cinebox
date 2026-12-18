-- Animes: marcação independente do tipo (filme ou série)
alter table public.titles add column is_anime boolean not null default false;
create index titles_anime_idx on public.titles (created_at desc) where is_published and is_anime;
