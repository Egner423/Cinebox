-- Sorteio mensal de Premium (roleta com os 10 que mais usaram o app no mês) + abertura dos episódios (botão "Pular abertura")

create table public.monthly_draws (
  month date primary key,
  winner_id uuid references auth.users(id) on delete set null,
  winner_name text,
  days_used int,
  prize_days int not null check (prize_days between 1 and 90),
  participants jsonb not null default '[]'::jsonb,
  drawn_at timestamptz not null default now()
);
alter table public.monthly_draws enable row level security;
revoke all on public.monthly_draws from anon, authenticated;

-- Os 10 do topo do mês: quem mais dias usou o app (desempate: pontos). Só quem participa do ranking.
create or replace function private.draw_candidates(p_month date)
returns table (user_id uuid, name text, avatar text, days int, points int)
language sql stable security definer set search_path = '' as $$
  select x.id, x.name, x.avatar, x.days, x.points from (
    select p.id, private.rank_name(p.display_name) as name, p.avatar,
      (select count(*)::int from public.watch_days d
        where d.user_id = p.id and d.day >= p_month and d.day < (p_month + interval '1 month')::date) as days,
      coalesce((select sum(l.points)::int from public.points_log l
        where l.user_id = p.id
          and l.earned_at >= (p_month::timestamp at time zone 'America/Sao_Paulo')
          and l.earned_at < ((p_month + interval '1 month')::timestamp at time zone 'America/Sao_Paulo')), 0) as points
    from public.profiles p
    where p.ranking_opt_in and p.role = 'user' and not p.is_blocked
  ) x
  where x.days > 0
  order by x.days desc, x.points desc, x.id
  limit 10;
$$;
revoke all on function private.draw_candidates(date) from public, anon, authenticated;

create or replace function public.admin_draw_candidates(p_month date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_m date := date_trunc('month', p_month)::date;
begin
  if not private.is_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'month', v_m,
    'days_in_month', (extract(day from (v_m + interval '1 month - 1 day')))::int,
    'drawn', (select jsonb_build_object('winner_name', winner_name, 'days_used', days_used, 'prize_days', prize_days, 'drawn_at', drawn_at, 'participants', participants)
              from public.monthly_draws where month = v_m),
    'candidates', coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'avatar', c.avatar, 'days', c.days, 'points', c.points)
                            order by c.days desc, c.points desc) from private.draw_candidates(v_m) c), '[]'::jsonb)
  );
end $$;

-- Sorteia (uma vez por mês), dá os dias de Premium ao ganhador e registra no histórico.
create or replace function public.admin_draw_monthly(p_month date, p_prize_days int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_m date := date_trunc('month', p_month)::date;
  v_cur date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  v_list jsonb; v_n int; v_idx int; v_win jsonb; v_uid uuid;
begin
  if not private.is_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  if p_prize_days is null or p_prize_days < 1 or p_prize_days > 90 then raise exception 'Prêmio inválido (1 a 90 dias).'; end if;
  if v_m > v_cur then raise exception 'Este mês ainda não começou.'; end if;
  perform pg_advisory_xact_lock(7002);
  if exists (select 1 from public.monthly_draws where month = v_m) then raise exception 'Este mês já foi sorteado.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('user_id', c.user_id, 'name', c.name, 'avatar', c.avatar, 'days', c.days, 'points', c.points)
                            order by c.days desc, c.points desc), '[]'::jsonb) into v_list from private.draw_candidates(v_m) c;
  v_n := jsonb_array_length(v_list);
  if v_n = 0 then raise exception 'Ninguém usou o app neste mês (entre quem participa do ranking).'; end if;
  v_idx := (('x' || substr(md5(gen_random_uuid()::text), 1, 8))::bit(32)::bigint % v_n)::int;
  v_win := v_list -> v_idx;
  v_uid := (v_win ->> 'user_id')::uuid;
  update public.profiles set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => p_prize_days) where id = v_uid;
  insert into public.monthly_draws (month, winner_id, winner_name, days_used, prize_days, participants)
  values (v_m, v_uid, v_win ->> 'name', (v_win ->> 'days')::int, p_prize_days,
          (select jsonb_agg(e - 'user_id') from jsonb_array_elements(v_list) e));
  insert into public.admin_log (action, target, details)
  values ('Sorteio mensal', v_uid::text, p_prize_days || ' dias de Premium (' || to_char(v_m, 'MM/YYYY') || ', ' || (v_win ->> 'name') || ')');
  return jsonb_build_object('winner_index', v_idx,
    'candidates', (select jsonb_agg(e - 'user_id') from jsonb_array_elements(v_list) e),
    'winner', v_win - 'user_id');
end $$;

create or replace function public.last_monthly_winner()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', winner_name, 'month', month, 'days', days_used, 'prize_days', prize_days, 'is_me', winner_id = auth.uid())
  from public.monthly_draws where winner_id is not null order by month desc limit 1;
$$;

revoke all on function public.admin_draw_candidates(date), public.admin_draw_monthly(date, int), public.last_monthly_winner() from public, anon;
grant execute on function public.admin_draw_candidates(date), public.admin_draw_monthly(date, int), public.last_monthly_winner() to authenticated;

-- Abertura dos episódios (segundos). Vazio = sem botão.
alter table public.episodes add column intro_start_s integer;
alter table public.episodes add column intro_end_s integer;
alter table public.episodes add constraint episodes_intro_ok
  check ((intro_start_s is null and intro_end_s is null)
      or (intro_start_s is not null and intro_end_s is not null and intro_start_s >= 0 and intro_end_s > intro_start_s and intro_end_s <= 7200));
