-- Top 10 da semana, suspensão por dias e histórico de ações do admin.

-- ───────── Top 10: títulos mais assistidos nos últimos 7 dias (só contagem agregada) ─────────
create or replace function public.top_titles_week(p_limit int default 10)
returns table (title_id uuid, viewers bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select h.title_id, count(distinct h.user_id) as viewers
  from public.watch_history h
  join public.titles t on t.id = h.title_id and t.is_published and t.has_video
  join public.profiles p on p.id = h.user_id and p.role <> 'admin'
  where h.updated_at > now() - interval '7 days'
  group by h.title_id
  order by viewers desc, max(h.updated_at) desc
  limit least(greatest(p_limit, 1), 20);
$$;
revoke all on function public.top_titles_week(int) from public;
grant execute on function public.top_titles_week(int) to anon, authenticated;

-- ───────── Suspensão por dias ─────────
alter table public.profiles
  add column if not exists suspended_until timestamptz,
  add column if not exists block_reason text;

create or replace function private.is_suspended(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = p_uid and (is_blocked or suspended_until > now())
  );
$$;

create or replace function private.can_watch(p_title_id uuid, p_episode_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;
  if private.is_admin() then
    return true;
  end if;
  if private.is_suspended(v_uid) then
    return false;
  end if;
  if exists (select 1 from public.profiles where id = v_uid and premium_until > now()) then
    return true;
  end if;
  if not exists (select 1 from public.ads where is_active) then
    return true;
  end if;
  return exists (
    select 1 from public.watch_grants g
    where g.user_id = v_uid
      and g.title_id = p_title_id
      and g.episode_id is not distinct from p_episode_id
      and g.expires_at > now()
  );
end;
$$;

create or replace function public.start_ad(p_title_id uuid, p_episode_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ad public.ads%rowtype;
  v_view uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;
  if private.is_suspended(v_uid) then
    raise exception 'Conta suspensa.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.titles t where t.id = p_title_id and (t.is_published or private.is_admin())
  ) then
    raise exception 'Título indisponível.' using errcode = '22023';
  end if;
  if p_episode_id is not null and not exists (
    select 1 from public.episodes e join public.seasons s on s.id = e.season_id
    where e.id = p_episode_id and s.title_id = p_title_id
  ) then
    raise exception 'Episódio inválido.' using errcode = '22023';
  end if;

  if private.can_watch(p_title_id, p_episode_id) then
    return jsonb_build_object('required', false);
  end if;

  select a.* into v_ad
  from public.ads a
  left join lateral (
    select max(v.started_at) as last_at
    from public.ad_views v where v.user_id = v_uid and v.ad_id = a.id
  ) l on true
  where a.is_active
  order by l.last_at nulls first, a.sort_order, a.created_at
  limit 1;

  if v_ad.id is null then
    return jsonb_build_object('required', false);
  end if;

  insert into public.ad_views (user_id, ad_id, title_id, episode_id, required_seconds)
  values (v_uid, v_ad.id, p_title_id, p_episode_id, v_ad.duration_seconds)
  returning id into v_view;

  return jsonb_build_object(
    'required', true,
    'view_id', v_view,
    'ad', jsonb_build_object(
      'title', v_ad.title,
      'description', v_ad.description,
      'media_type', v_ad.media_type,
      'media_path', v_ad.media_path,
      'duration_seconds', v_ad.duration_seconds,
      'link_url', v_ad.link_url
    )
  );
end;
$$;

-- Lista de usuários passa a trazer a suspensão.
drop function if exists public.admin_list_users(text, int, int);
create function public.admin_list_users(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, email text, username text, display_name text, role text,
  premium_until timestamptz, is_blocked boolean, created_at timestamptz,
  suspended_until timestamptz, block_reason text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select p.id, u.email::text, p.username, p.display_name, p.role,
         p.premium_until, p.is_blocked, p.created_at, p.suspended_until, p.block_reason
  from public.profiles p
  join auth.users u on u.id = p.id
  where coalesce(p_search, '') = ''
     or u.email ilike '%' || p_search || '%'
     or p.display_name ilike '%' || p_search || '%'
     or p.username ilike '%' || p_search || '%'
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
end;
$$;
revoke all on function public.admin_list_users(text, int, int) from public, anon;
grant execute on function public.admin_list_users(text, int, int) to authenticated;

-- Desbloquear limpa também a suspensão.
create or replace function public.admin_set_blocked(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  update public.profiles
     set is_blocked = p_blocked,
         suspended_until = case when p_blocked then suspended_until else null end,
         block_reason = case when p_blocked then block_reason else null end
   where id = p_user_id and role <> 'admin';
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = '22023';
  end if;
end;
$$;

-- Suspende por p_days dias (1 a 365), com motivo opcional. Para bloqueio sem prazo use admin_set_blocked.
create or replace function public.admin_suspend_user(p_user_id uuid, p_days int, p_reason text default null)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_until timestamptz;
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception 'Informe de 1 a 365 dias.' using errcode = '22023';
  end if;
  v_until := now() + make_interval(days => p_days);
  update public.profiles
     set suspended_until = v_until, block_reason = nullif(left(trim(coalesce(p_reason, '')), 200), '')
   where id = p_user_id and role <> 'admin';
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = '22023';
  end if;
  return v_until;
end;
$$;
revoke all on function public.admin_suspend_user(uuid, int, text) from public, anon;
grant execute on function public.admin_suspend_user(uuid, int, text) to authenticated;

-- Cada pessoa pode saber o motivo/prazo da própria suspensão.
create or replace function public.my_suspension()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.is_blocked then jsonb_build_object('suspended', true, 'until', null, 'reason', p.block_reason)
    when p.suspended_until > now() then jsonb_build_object('suspended', true, 'until', p.suspended_until, 'reason', p.block_reason)
    else jsonb_build_object('suspended', false)
  end
  from public.profiles p where p.id = auth.uid();
$$;
revoke all on function public.my_suspension() from public, anon;
grant execute on function public.my_suspension() to authenticated;

-- ───────── Histórico de ações do admin ─────────
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  admin_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) between 1 and 60),
  target text check (char_length(target) <= 200),
  details text check (char_length(details) <= 500)
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;
grant select on public.admin_log to authenticated;
create policy "admin_log_select_admin" on public.admin_log
  for select to authenticated using ((select private.is_admin()));

create or replace function public.admin_log_add(p_action text, p_target text default null, p_details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  insert into public.admin_log (admin_id, action, target, details)
  values (auth.uid(), left(p_action, 60), left(p_target, 200), left(p_details, 500));
end;
$$;
revoke all on function public.admin_log_add(text, text, text) from public, anon;
grant execute on function public.admin_log_add(text, text, text) to authenticated;
