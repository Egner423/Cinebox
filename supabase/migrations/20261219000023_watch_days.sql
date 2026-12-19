-- Dias em que o usuário assistiu (para a sequência de dias seguidos) e tempo assistido
create table public.watch_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.watch_days enable row level security;
create policy "watch_days_select_own" on public.watch_days for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.watch_days from anon, authenticated;
grant select on public.watch_days to authenticated;

create or replace function private.touch_watch_day() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.watch_days (user_id, day) values (new.user_id, (now() at time zone 'America/Sao_Paulo')::date)
  on conflict do nothing;
  return new;
end $$;
create trigger watch_history_touch_day after insert or update on public.watch_history
  for each row execute function private.touch_watch_day();

insert into public.watch_days (user_id, day)
select distinct user_id, (updated_at at time zone 'America/Sao_Paulo')::date from public.watch_history
on conflict do nothing;

create or replace function public.my_activity_stats()
returns table (seconds bigint, streak int, days int)
language plpgsql stable security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'America/Sao_Paulo')::date; v_streak int;
begin
  select coalesce((
    select r.n from (
      select count(*)::int as n, max(day) as last_day from (
        select day, day - (row_number() over (order by day))::int as grp
        from public.watch_days where user_id = (select auth.uid())) g
      group by grp) r
    where r.last_day >= v_today - 1 order by r.last_day desc limit 1), 0) into v_streak;
  return query select
    coalesce((select sum(case when w.completed then coalesce(w.duration_seconds, w.position_seconds) else w.position_seconds end)
              from public.watch_history w where w.user_id = (select auth.uid())), 0)::bigint,
    v_streak,
    (select count(*)::int from public.watch_days where user_id = (select auth.uid()));
end $$;
revoke all on function public.my_activity_stats() from public, anon;
grant execute on function public.my_activity_stats() to authenticated;
