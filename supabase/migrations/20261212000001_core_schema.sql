-- CINEBOX: esquema principal (tabelas, índices, gatilhos)

create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- Perfis (1 por usuário do Supabase Auth)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Verifica se o usuário logado é administrador (fica em schema privado, fora da API)
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke execute on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Cria o perfil automaticamente no cadastro (sempre como 'user')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Categorias
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- Filmes e séries
create table public.titles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('movie', 'series')),
  title text not null,
  slug text not null unique,
  synopsis text,
  release_year int check (release_year between 1888 and 2100),
  duration_minutes int check (duration_minutes > 0),
  age_rating text,
  tmdb_id int,
  poster_path text,          -- capa enviada para o Supabase Storage (bucket posters)
  banner_path text,          -- banner enviado para o Supabase Storage (bucket banners)
  tmdb_poster_path text,     -- imagem servida pelo CDN do TMDB (não é copiada)
  tmdb_backdrop_path text,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, tmdb_id)
);

create trigger titles_set_updated_at
  before update on public.titles
  for each row execute function public.set_updated_at();

create table public.title_categories (
  title_id uuid not null references public.titles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (title_id, category_id)
);

-- Temporadas e episódios (séries)
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles(id) on delete cascade,
  season_number int not null check (season_number >= 0),
  name text,
  created_at timestamptz not null default now(),
  unique (title_id, season_number)
);

create table public.episodes (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  episode_number int not null check (episode_number > 0),
  name text not null,
  synopsis text,
  duration_minutes int check (duration_minutes > 0),
  still_path text,
  created_at timestamptz not null default now(),
  unique (season_id, episode_number)
);

-- Fonte de vídeo autorizada (somente usuários logados conseguem ler)
create table public.video_sources (
  id uuid primary key default gen_random_uuid(),
  title_id uuid references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  url text not null check (url ~* '^https://'),
  format text not null check (format in ('mp4', 'hls')),
  created_at timestamptz not null default now(),
  check ((title_id is not null)::int + (episode_id is not null)::int = 1)
);
create unique index video_sources_title_uidx on public.video_sources (title_id) where title_id is not null;
create unique index video_sources_episode_uidx on public.video_sources (episode_id) where episode_id is not null;

-- Minha Lista
create table public.my_list (
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

-- Continuar Assistindo (1 linha por usuário e título; guarda o último episódio)
create table public.watch_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete set null,
  position_seconds int not null default 0 check (position_seconds >= 0),
  duration_seconds int check (duration_seconds >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

create trigger watch_history_set_updated_at
  before update on public.watch_history
  for each row execute function public.set_updated_at();

-- Índices para consultas rápidas
create index titles_kind_created_idx on public.titles (kind, created_at desc) where is_published;
create index titles_featured_idx on public.titles (created_at desc) where is_featured and is_published;
create index titles_title_trgm_idx on public.titles using gin (title extensions.gin_trgm_ops);
create index titles_created_by_idx on public.titles (created_by);
create index title_categories_category_idx on public.title_categories (category_id, title_id);
create index seasons_title_idx on public.seasons (title_id);
create index episodes_season_idx on public.episodes (season_id);
create index my_list_user_added_idx on public.my_list (user_id, added_at desc);
create index my_list_title_idx on public.my_list (title_id);
create index watch_history_user_updated_idx on public.watch_history (user_id, updated_at desc);
create index watch_history_title_idx on public.watch_history (title_id);
create index watch_history_episode_idx on public.watch_history (episode_id);
