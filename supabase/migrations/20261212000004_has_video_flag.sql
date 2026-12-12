-- CINEBOX: indica se o título tem vídeo cadastrado, sem expor a URL do vídeo
-- (video_sources só pode ser lido por usuários logados).

alter table public.titles add column has_video boolean not null default false;

create or replace function private.refresh_has_video(p_title_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.titles t
  set has_video =
    exists (select 1 from public.video_sources vs where vs.title_id = t.id)
    or exists (
      select 1
      from public.video_sources vs
      join public.episodes e on e.id = vs.episode_id
      join public.seasons s on s.id = e.season_id
      where s.title_id = t.id
    )
  where t.id = p_title_id;
$$;
revoke execute on function private.refresh_has_video(uuid) from public, anon, authenticated;

create or replace function private.video_sources_refresh_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title uuid;
  v_ep uuid;
begin
  if tg_op = 'DELETE' then
    v_title := old.title_id; v_ep := old.episode_id;
  else
    v_title := new.title_id; v_ep := new.episode_id;
  end if;

  if v_title is null and v_ep is not null then
    select s.title_id into v_title
    from public.episodes e join public.seasons s on s.id = e.season_id
    where e.id = v_ep;
  end if;

  if v_title is not null then
    perform private.refresh_has_video(v_title);
  end if;
  return null;
end;
$$;
revoke execute on function private.video_sources_refresh_flag() from public, anon, authenticated;

create trigger video_sources_refresh_flag
  after insert or update or delete on public.video_sources
  for each row execute function private.video_sources_refresh_flag();

-- Cobre o caso de apagar episódios (o vídeo some junto com eles)
create or replace function private.episodes_refresh_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title uuid;
begin
  select s.title_id into v_title from public.seasons s where s.id = old.season_id;
  if v_title is not null then
    perform private.refresh_has_video(v_title);
  end if;
  return null;
end;
$$;
revoke execute on function private.episodes_refresh_flag() from public, anon, authenticated;

create trigger episodes_refresh_flag
  after delete on public.episodes
  for each row execute function private.episodes_refresh_flag();
