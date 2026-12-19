-- Histórico de um usuário para o admin: o que assistiu, aparelhos e pagamentos (só leitura)
create or replace function public.admin_user_activity(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not private.is_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'history', coalesce((
      select jsonb_agg(h order by h.updated_at desc) from (
        select t.title, t.kind::text as kind, s.season_number, e.episode_number, e.name as episode_name,
               w.position_seconds, w.duration_seconds, w.completed, w.updated_at
        from public.watch_history w
        join public.titles t on t.id = w.title_id
        left join public.episodes e on e.id = w.episode_id
        left join public.seasons s on s.id = e.season_id
        where w.user_id = p_user
        order by w.updated_at desc limit 100) h), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(d order by d.last_seen desc) from (
        select name, created_at, last_seen from public.user_devices where user_id = p_user) d), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(p order by p.created_at desc) from (
        select plan_days, amount_cents, status, created_at from public.payments where user_id = p_user limit 20) p), '[]'::jsonb),
    'points', coalesce((select sum(points) from public.points_log where user_id = p_user), 0),
    'watched', (select count(*) from public.watched where user_id = p_user)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_user_activity(uuid) from public, anon;
grant execute on function public.admin_user_activity(uuid) to authenticated;
