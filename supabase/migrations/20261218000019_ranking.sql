-- Pontos por filme/episódio assistido + ranking semanal opcional (prêmio: 4 dias de Premium)
alter table public.profiles add column ranking_opt_in boolean not null default false;
grant update (ranking_opt_in) on public.profiles to authenticated;

create table public.points_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null,
  title_id uuid not null references public.titles(id) on delete cascade,
  points int not null check (points > 0),
  earned_at timestamptz not null default now(),
  primary key (user_id, target_id)
);
create index points_log_earned_idx on public.points_log (earned_at desc);
alter table public.points_log enable row level security;
create policy "points_select_own" on public.points_log for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.points_log from anon, authenticated;
grant select on public.points_log to authenticated;

create table public.ranking_prizes (
  week_start timestamptz primary key,
  user_id uuid references auth.users(id) on delete set null,
  points int,
  days int not null default 4,
  granted_at timestamptz not null default now()
);
alter table public.ranking_prizes enable row level security;
revoke all on public.ranking_prizes from anon, authenticated;

create or replace function private.week_start(p_ts timestamptz)
returns timestamptz language sql immutable set search_path = '' as $$
  select date_trunc('week', p_ts at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
$$;

-- Pontos só quando o título é terminado de verdade: 10 por filme, 2 por episódio, 1 vez por título/episódio,
-- só com autorização de assistir ativa (watch_grants), duração mínima e teto diário.
create or replace function public.award_points_on_complete()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_target uuid := coalesce(new.episode_id, new.title_id); v_pts int := case when new.episode_id is null then 10 else 2 end;
begin
  if not new.completed then return new; end if;
  if tg_op = 'UPDATE' and old.completed and old.episode_id is not distinct from new.episode_id then return new; end if;
  if coalesce(new.duration_seconds, 0) < 300 then return new; end if;
  if new.position_seconds < new.duration_seconds * 0.9 then return new; end if;
  if not exists (select 1 from public.profiles where id = new.user_id and role = 'user') then return new; end if;
  if not exists (
    select 1 from public.watch_grants g
    where g.user_id = new.user_id and g.title_id = new.title_id
      and g.episode_id is not distinct from new.episode_id
      and g.expires_at > now() - interval '10 minutes'
  ) then return new; end if;
  if coalesce((select sum(points) from public.points_log
               where user_id = new.user_id
                 and earned_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'), 0) + v_pts > 100
  then return new; end if;
  insert into public.points_log (user_id, target_id, title_id, points) values (new.user_id, v_target, new.title_id, v_pts)
  on conflict do nothing;
  return new;
end $$;
create trigger watch_history_award_points
  after insert or update of completed, episode_id on public.watch_history
  for each row execute function public.award_points_on_complete();
revoke all on function public.award_points_on_complete() from public, anon, authenticated;

-- Fecha as semanas já encerradas e dá o prêmio (4 dias de Premium) ao 1º do ranking, uma vez por semana.
create or replace function public.ranking_settle()
returns void language plpgsql security definer set search_path = '' as $$
declare v_cur timestamptz := private.week_start(now()); v_w timestamptz; v_win record; i int;
begin
  perform pg_advisory_xact_lock(7001);
  for i in reverse 8..1 loop
    v_w := v_cur - make_interval(weeks => i);
    continue when exists (select 1 from public.ranking_prizes where week_start = v_w);
    select l.user_id, sum(l.points)::int as pts, max(l.earned_at) as last_at into v_win
    from public.points_log l join public.profiles p on p.id = l.user_id
    where l.earned_at >= v_w and l.earned_at < v_w + interval '7 days'
      and p.ranking_opt_in and p.role = 'user' and not p.is_blocked
    group by l.user_id having sum(l.points) >= 10
    order by pts desc, last_at asc limit 1;
    if v_win.user_id is null then
      insert into public.ranking_prizes (week_start) values (v_w);
    else
      insert into public.ranking_prizes (week_start, user_id, points, days) values (v_w, v_win.user_id, v_win.pts, 4);
      update public.profiles set premium_until = greatest(coalesce(premium_until, now()), now()) + interval '4 days' where id = v_win.user_id;
      insert into public.admin_log (action, target, details)
      values ('Prêmio do ranking', v_win.user_id::text, '4 dias de Premium pela semana de ' || to_char(v_w at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ' (' || v_win.pts || ' pontos)');
    end if;
  end loop;
end $$;

create or replace function private.rank_name(p_display text)
returns text language sql immutable set search_path = '' as $$
  select case when p_display is null or p_display = '' or position('@' in p_display) > 0 then 'Usuário' else p_display end;
$$;

-- Top 20 da semana (p_offset 0 = atual, 1 = passada). Só aparecem quem ativou o ranking.
create or replace function public.ranking_week(p_offset int default 0)
returns table (rank int, name text, avatar text, points int, is_me boolean)
language sql security definer stable set search_path = '' as $$
  with w as (select private.week_start(now()) - make_interval(weeks => greatest(0, least(coalesce(p_offset, 0), 8))) as s),
  t as (
    select l.user_id, sum(l.points)::int as pts, max(l.earned_at) as last_at
    from public.points_log l join public.profiles p on p.id = l.user_id, w
    where l.earned_at >= w.s and l.earned_at < w.s + interval '7 days'
      and p.ranking_opt_in and p.role = 'user' and not p.is_blocked
    group by l.user_id
  )
  select (row_number() over (order by t.pts desc, t.last_at asc))::int, private.rank_name(p.display_name), p.avatar, t.pts, t.user_id = auth.uid()
  from t join public.profiles p on p.id = t.user_id
  order by 1 limit 20;
$$;

create or replace function public.my_ranking()
returns jsonb language sql security definer stable set search_path = '' as $$
  with w as (select private.week_start(now()) as s),
  me as (select ranking_opt_in as opt from public.profiles where id = auth.uid()),
  wk as (
    select l.user_id, sum(l.points)::int as pts, max(l.earned_at) as last_at
    from public.points_log l join public.profiles p on p.id = l.user_id, w
    where l.earned_at >= w.s and l.earned_at < w.s + interval '7 days' and p.ranking_opt_in and p.role = 'user' and not p.is_blocked
    group by l.user_id
  ),
  ranked as (select user_id, pts, (row_number() over (order by pts desc, last_at asc))::int as rk from wk)
  select jsonb_build_object(
    'opt_in', coalesce((select opt from me), false),
    'week_points', coalesce((select sum(points) from public.points_log, w where user_id = auth.uid() and earned_at >= w.s and earned_at < w.s + interval '7 days'), 0),
    'total_points', coalesce((select sum(points) from public.points_log where user_id = auth.uid()), 0),
    'rank', (select rk from ranked where user_id = auth.uid()),
    'week_end', (select (s + interval '7 days') from w),
    'last_winner', (select jsonb_build_object('name', private.rank_name(p.display_name), 'points', rp.points, 'week', rp.week_start, 'is_me', rp.user_id = auth.uid())
                    from public.ranking_prizes rp join public.profiles p on p.id = rp.user_id
                    where rp.user_id is not null order by rp.week_start desc limit 1)
  );
$$;

revoke all on function public.ranking_settle(), public.ranking_week(int), public.my_ranking() from public, anon;
grant execute on function public.ranking_settle(), public.ranking_week(int), public.my_ranking() to authenticated;
revoke all on function private.week_start(timestamptz), private.rank_name(text) from public, anon, authenticated;
