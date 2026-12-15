-- Reações rápidas, reportes de vídeo com problema e painel de ganhos.

-- ───────── Reações (curtir / não curtir) ─────────
create table if not exists public.title_reactions (
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  reaction smallint not null check (reaction in (1, -1)),
  created_at timestamptz not null default now(),
  primary key (user_id, title_id)
);
create index if not exists title_reactions_title_idx on public.title_reactions (title_id);
alter table public.title_reactions enable row level security;
revoke all on public.title_reactions from anon, authenticated;

-- p_value: 1 curtir, -1 não curtir, 0 remover
create or replace function public.set_reaction(p_title_id uuid, p_value int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;
  if p_value not in (-1, 0, 1) then
    raise exception 'Reação inválida.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.titles t where t.id = p_title_id and (t.is_published or private.is_admin())) then
    raise exception 'Título indisponível.' using errcode = '22023';
  end if;
  if p_value = 0 then
    delete from public.title_reactions where user_id = v_uid and title_id = p_title_id;
  else
    insert into public.title_reactions (user_id, title_id, reaction)
    values (v_uid, p_title_id, p_value)
    on conflict (user_id, title_id) do update set reaction = excluded.reaction, created_at = now();
  end if;
end;
$$;
revoke all on function public.set_reaction(uuid, int) from public, anon;
grant execute on function public.set_reaction(uuid, int) to authenticated;

create or replace function public.title_reaction_stats(p_title_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'likes', count(*) filter (where reaction = 1),
    'dislikes', count(*) filter (where reaction = -1),
    'mine', (select r.reaction from public.title_reactions r where r.title_id = p_title_id and r.user_id = auth.uid())
  )
  from public.title_reactions where title_id = p_title_id;
$$;
revoke all on function public.title_reaction_stats(uuid) from public;
grant execute on function public.title_reaction_stats(uuid) to anon, authenticated;

create or replace function public.admin_reaction_stats()
returns table (title_id uuid, likes bigint, dislikes bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select r.title_id, count(*) filter (where r.reaction = 1), count(*) filter (where r.reaction = -1)
  from public.title_reactions r group by r.title_id;
end;
$$;
revoke all on function public.admin_reaction_stats() from public, anon;
grant execute on function public.admin_reaction_stats() to authenticated;

-- ───────── Vídeo com problema ─────────
create table if not exists public.video_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  kind text not null check (kind in ('travando', 'sem_audio', 'sem_imagem', 'legenda', 'outro')),
  note text check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists video_reports_open_idx on public.video_reports (title_id, episode_id) where status = 'open';
create index if not exists video_reports_user_idx on public.video_reports (user_id, created_at desc);
create index if not exists video_reports_episode_idx on public.video_reports (episode_id);
alter table public.video_reports enable row level security;
revoke all on public.video_reports from anon, authenticated;

create or replace function public.report_video_problem(
  p_title_id uuid, p_episode_id uuid, p_kind text, p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;
  if p_kind not in ('travando', 'sem_audio', 'sem_imagem', 'legenda', 'outro') then
    raise exception 'Tipo de problema inválido.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.titles t where t.id = p_title_id) then
    raise exception 'Título indisponível.' using errcode = '22023';
  end if;
  if p_episode_id is not null and not exists (
    select 1 from public.episodes e join public.seasons s on s.id = e.season_id
    where e.id = p_episode_id and s.title_id = p_title_id
  ) then
    raise exception 'Episódio inválido.' using errcode = '22023';
  end if;
  -- Mesmo problema, mesmo conteúdo, mesma pessoa: só 1 por hora.
  if exists (
    select 1 from public.video_reports
    where user_id = v_uid and title_id = p_title_id and episode_id is not distinct from p_episode_id
      and kind = p_kind and created_at > now() - interval '1 hour'
  ) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  if (select count(*) from public.video_reports where user_id = v_uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Muitos avisos hoje. Tente amanhã.' using errcode = '23514';
  end if;
  insert into public.video_reports (user_id, title_id, episode_id, kind, note)
  values (v_uid, p_title_id, p_episode_id, p_kind, nullif(left(trim(coalesce(p_note, '')), 300), ''));
  return jsonb_build_object('ok', true, 'duplicate', false);
end;
$$;
revoke all on function public.report_video_problem(uuid, uuid, text, text) from public, anon;
grant execute on function public.report_video_problem(uuid, uuid, text, text) to authenticated;

create or replace function public.admin_video_problems()
returns table (
  title_id uuid, episode_id uuid, title text, episode_label text,
  reports bigint, users bigint, last_at timestamptz, kinds text[], notes text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select r.title_id, r.episode_id, t.title,
         case when e.id is null then null else 'T' || s.season_number || ' E' || e.episode_number || ' · ' || e.name end,
         count(*)::bigint, count(distinct r.user_id)::bigint, max(r.created_at),
         array_agg(distinct r.kind),
         (array_agg(r.note order by r.created_at desc) filter (where r.note is not null))[1:3]
  from public.video_reports r
  join public.titles t on t.id = r.title_id
  left join public.episodes e on e.id = r.episode_id
  left join public.seasons s on s.id = e.season_id
  where r.status = 'open'
  group by r.title_id, r.episode_id, t.title, e.id, s.season_number, e.episode_number, e.name
  order by count(distinct r.user_id) desc, max(r.created_at) desc;
end;
$$;
revoke all on function public.admin_video_problems() from public, anon;
grant execute on function public.admin_video_problems() to authenticated;

create or replace function public.admin_resolve_video_reports(p_title_id uuid, p_episode_id uuid default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  update public.video_reports
     set status = 'resolved', resolved_at = now()
   where status = 'open' and title_id = p_title_id and episode_id is not distinct from p_episode_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.admin_resolve_video_reports(uuid, uuid) from public, anon;
grant execute on function public.admin_resolve_video_reports(uuid, uuid) to authenticated;

-- Resumo para o alerta no painel: vídeos com aviso aberto e quantos têm 3+ pessoas reclamando.
create or replace function public.admin_problem_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'videos', count(*),
      'critical', count(*) filter (where u >= 3)
    )
    from (
      select count(distinct user_id) as u
      from public.video_reports where status = 'open'
      group by title_id, episode_id
    ) g
  );
end;
$$;
revoke all on function public.admin_problem_summary() from public, anon;
grant execute on function public.admin_problem_summary() to authenticated;

-- ───────── Painel de ganhos (só pagamentos aprovados, fuso de São Paulo) ─────────
create or replace function public.admin_earnings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Sao_Paulo';
  v_today date := (now() at time zone v_tz)::date;
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'today_cents', coalesce((select sum(amount_cents) from public.payments
       where status = 'approved' and (reviewed_at at time zone v_tz)::date = v_today), 0),
    'last7_cents', coalesce((select sum(amount_cents) from public.payments
       where status = 'approved' and (reviewed_at at time zone v_tz)::date > v_today - 7), 0),
    'month_cents', coalesce((select sum(amount_cents) from public.payments
       where status = 'approved' and date_trunc('month', reviewed_at at time zone v_tz) = date_trunc('month', v_today::timestamp)), 0),
    'total_cents', coalesce((select sum(amount_cents) from public.payments where status = 'approved'), 0),
    'approved_count', (select count(*) from public.payments where status = 'approved'),
    'pending_count', (select count(*) from public.payments where status = 'pending'),
    'pending_cents', coalesce((select sum(amount_cents) from public.payments where status = 'pending'), 0),
    'by_month', coalesce((
      select jsonb_agg(jsonb_build_object('month', m, 'cents', c, 'count', n) order by m desc)
      from (
        select to_char(reviewed_at at time zone v_tz, 'YYYY-MM') as m, sum(amount_cents) as c, count(*) as n
        from public.payments
        where status = 'approved' and reviewed_at > now() - interval '13 months'
        group by 1 order by 1 desc limit 12
      ) x
    ), '[]'::jsonb),
    'by_plan', coalesce((
      select jsonb_agg(jsonb_build_object('plan', plan_id, 'days', plan_days, 'cents', c, 'count', n) order by c desc)
      from (
        select plan_id, plan_days, sum(amount_cents) as c, count(*) as n
        from public.payments where status = 'approved' group by plan_id, plan_days
      ) y
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_earnings() from public, anon;
grant execute on function public.admin_earnings() to authenticated;
