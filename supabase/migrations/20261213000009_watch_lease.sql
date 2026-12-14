-- Anúncio a cada vez que o usuário abre o conteúdo:
-- a autorização (watch_grants) agora vale só enquanto o player está aberto.
--  * complete_ad: autorização curta (10 min) só para dar tempo do player abrir
--  * touch_watch: o player renova por ~100 s a cada 30 s enquanto está aberto
--  * end_watch: ao fechar o player a autorização termina na hora
create or replace function public.complete_ad(p_view_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_view public.ad_views%rowtype;
  v_wait numeric;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;

  select * into v_view from public.ad_views where id = p_view_id and user_id = v_uid for update;
  if not found then
    raise exception 'Exibição não encontrada.' using errcode = '22023';
  end if;

  if v_view.completed_at is null then
    v_wait := v_view.required_seconds * 0.9 - extract(epoch from (now() - v_view.started_at));
    if v_wait > 0 then
      return jsonb_build_object('ok', false, 'remaining_seconds', ceil(v_wait));
    end if;
    update public.ad_views set completed_at = now() where id = v_view.id;
  end if;

  insert into public.watch_grants (user_id, title_id, episode_id, ad_view_id, expires_at)
  values (v_uid, v_view.title_id, v_view.episode_id, v_view.id, now() + interval '10 minutes')
  on conflict (user_id, title_id, (coalesce(episode_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  do update set expires_at = excluded.expires_at, ad_view_id = excluded.ad_view_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.touch_watch(p_title_id uuid, p_episode_id uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.watch_grants
     set expires_at = now() + interval '100 seconds'
   where user_id = auth.uid()
     and title_id = p_title_id
     and episode_id is not distinct from p_episode_id
     and expires_at > now();
$$;

create or replace function public.end_watch(p_title_id uuid, p_episode_id uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.watch_grants
     set expires_at = now()
   where user_id = auth.uid()
     and title_id = p_title_id
     and episode_id is not distinct from p_episode_id
     and expires_at > now();
$$;

revoke all on function public.touch_watch(uuid, uuid) from public, anon;
revoke all on function public.end_watch(uuid, uuid) from public, anon;
grant execute on function public.touch_watch(uuid, uuid) to authenticated;
grant execute on function public.end_watch(uuid, uuid) to authenticated;
