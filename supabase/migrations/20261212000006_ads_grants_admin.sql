-- CINEBOX: anúncios, conclusão de anúncios, autorização temporária de exibição,
-- funções do administrador e buckets de comprovantes e anúncios.

-- ANÚNCIOS (somente o admin lê e escreve a tabela; usuários recebem o anúncio por start_ad)
create table public.ads (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  media_type text not null check (media_type in ('image', 'video')),
  media_path text not null,                       -- bucket "ads"
  duration_seconds int not null check (duration_seconds between 3 and 120),
  link_url text check (link_url is null or link_url ~* '^https?://'),
  is_active boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ads_active_order_idx on public.ads (sort_order, created_at) where is_active;

create trigger ads_set_updated_at
  before update on public.ads
  for each row execute function public.set_updated_at();

alter table public.ads enable row level security;
create policy "ads_admin_select" on public.ads
  for select to authenticated using ((select private.is_admin()));
create policy "ads_admin_insert" on public.ads
  for insert to authenticated with check ((select private.is_admin()));
create policy "ads_admin_update" on public.ads
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "ads_admin_delete" on public.ads
  for delete to authenticated using ((select private.is_admin()));
revoke all on public.ads from anon;

-- EXIBIÇÕES: cada anúncio iniciado fica registrado (o horário de início é do SERVIDOR)
create table public.ad_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ad_id uuid references public.ads(id) on delete set null,
  title_id uuid not null references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  required_seconds int not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index ad_views_user_idx on public.ad_views (user_id, started_at desc);
create index ad_views_ad_idx on public.ad_views (ad_id);
create index ad_views_title_idx on public.ad_views (title_id);
create index ad_views_episode_idx on public.ad_views (episode_id);

alter table public.ad_views enable row level security;
create policy "ad_views_select_own_or_admin" on public.ad_views
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
revoke all on public.ad_views from anon;
revoke insert, update, delete, truncate on public.ad_views from authenticated;

-- AUTORIZAÇÕES TEMPORÁRIAS: valem para UM conteúdo (filme ou episódio) de UM usuário
create table public.watch_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  ad_view_id uuid references public.ad_views(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index watch_grants_content_uidx
  on public.watch_grants (user_id, title_id, (coalesce(episode_id, '00000000-0000-0000-0000-000000000000'::uuid)));
create index watch_grants_title_idx on public.watch_grants (title_id);
create index watch_grants_episode_idx on public.watch_grants (episode_id);
create index watch_grants_ad_view_idx on public.watch_grants (ad_view_id);

alter table public.watch_grants enable row level security;
create policy "watch_grants_select_own" on public.watch_grants
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.watch_grants from anon;
revoke insert, update, delete, truncate on public.watch_grants from authenticated;

-- FUNÇÕES PRIVADAS usadas pela RLS

create or replace function private.episode_title_id(p_episode_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.title_id
  from public.episodes e join public.seasons s on s.id = e.season_id
  where e.id = p_episode_id;
$$;

-- Pode assistir? Admin: sim. Bloqueado: não. Premium: sim. Sem anúncios ativos: sim.
-- Free com anúncios: só com autorização temporária válida para ESTE conteúdo.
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
  if exists (select 1 from public.profiles where id = v_uid and is_blocked) then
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

revoke all on function private.episode_title_id(uuid) from public, anon;
revoke all on function private.can_watch(uuid, uuid) from public, anon;
grant execute on function private.episode_title_id(uuid) to authenticated;
grant execute on function private.can_watch(uuid, uuid) to authenticated;

-- O link do vídeo só é entregue a quem pode assistir (a regra vive no banco, não na tela).
drop policy "video_sources_select_authenticated" on public.video_sources;
create policy "video_sources_select_allowed" on public.video_sources
  for select to authenticated
  using (
    (
      title_id is not null
      and exists (select 1 from public.titles t where t.id = video_sources.title_id)
      and private.can_watch(title_id, null)
    )
    or (
      episode_id is not null
      and exists (select 1 from public.episodes e where e.id = video_sources.episode_id)
      and private.can_watch(private.episode_title_id(episode_id), episode_id)
    )
  );

-- start_ad: o servidor decide se precisa de anúncio, escolhe qual (rodízio) e registra o início.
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
  if exists (select 1 from public.profiles where id = v_uid and is_blocked) then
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

  -- Rodízio: o anúncio exibido há mais tempo (ou nunca) para este usuário vem primeiro.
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

-- complete_ad: só conclui se passou o tempo do anúncio NO RELÓGIO DO SERVIDOR.
-- A autorização criada vale só para o conteúdo daquela exibição e expira em 4 horas.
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
  values (v_uid, v_view.title_id, v_view.episode_id, v_view.id, now() + interval '4 hours')
  on conflict (user_id, title_id, (coalesce(episode_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  do update set expires_at = excluded.expires_at, ad_view_id = excluded.ad_view_id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.start_ad(uuid, uuid) from public, anon;
revoke all on function public.complete_ad(uuid) from public, anon;
grant execute on function public.start_ad(uuid, uuid) to authenticated;
grant execute on function public.complete_ad(uuid) to authenticated;

-- FUNÇÕES DO ADMINISTRADOR (todas verificam o admin dentro do banco)

create or replace function public.admin_stats()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users_total',       (select count(*) from public.profiles where role = 'user'),
    'users_premium',     (select count(*) from public.profiles where role = 'user' and premium_until > now()),
    'users_free',        (select count(*) from public.profiles where role = 'user' and (premium_until is null or premium_until <= now())),
    'payments_pending',  (select count(*) from public.payments where status = 'pending'),
    'payments_approved', (select count(*) from public.payments where status = 'approved'),
    'payments_rejected', (select count(*) from public.payments where status = 'rejected'),
    'ads_total',         (select count(*) from public.ads),
    'ads_active',        (select count(*) from public.ads where is_active),
    'ad_plays',          (select count(*) from public.ad_views),
    'ad_completions',    (select count(*) from public.ad_views where completed_at is not null)
  );
end;
$$;

create or replace function public.admin_list_users(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, email text, username text, display_name text, role text,
  premium_until timestamptz, is_blocked boolean, created_at timestamptz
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
         p.premium_until, p.is_blocked, p.created_at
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
  update public.profiles set is_blocked = p_blocked where id = p_user_id and role <> 'admin';
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = '22023';
  end if;
end;
$$;

-- p_days > 0 soma dias ao Premium (a partir de hoje ou do vencimento); p_days = 0 encerra o Premium.
create or replace function public.admin_adjust_premium(p_user_id uuid, p_days int)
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
  if p_days < 0 or p_days > 3650 then
    raise exception 'Quantidade de dias inválida.' using errcode = '22023';
  end if;

  if p_days = 0 then
    update public.profiles set premium_until = null where id = p_user_id and role <> 'admin'
    returning premium_until into v_until;
  else
    update public.profiles
    set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => p_days)
    where id = p_user_id and role <> 'admin'
    returning premium_until into v_until;
  end if;
  if not found then
    raise exception 'Usuário não encontrado.' using errcode = '22023';
  end if;
  return v_until;
end;
$$;

revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_list_users(text, int, int) from public, anon;
revoke all on function public.admin_set_blocked(uuid, boolean) from public, anon;
revoke all on function public.admin_adjust_premium(uuid, int) from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_list_users(text, int, int) to authenticated;
grant execute on function public.admin_set_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_adjust_premium(uuid, int) to authenticated;

-- BUCKETS: anúncios (público para leitura; só o admin envia) e comprovantes (privado)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('ads', 'ads', true, 52428800,
   array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
  ('receipts', 'receipts', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "admin_select_ads" on storage.objects
  for select to authenticated using (bucket_id = 'ads' and (select private.is_admin()));
create policy "admin_insert_ads" on storage.objects
  for insert to authenticated with check (bucket_id = 'ads' and (select private.is_admin()));
create policy "admin_update_ads" on storage.objects
  for update to authenticated
  using (bucket_id = 'ads' and (select private.is_admin()))
  with check (bucket_id = 'ads' and (select private.is_admin()));
create policy "admin_delete_ads" on storage.objects
  for delete to authenticated using (bucket_id = 'ads' and (select private.is_admin()));

-- Comprovantes: cada usuário envia e vê só a própria pasta (receipts/<id do usuário>/...); o admin vê tudo.
create policy "receipts_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "receipts_select_own_or_admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  );
create policy "receipts_admin_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'receipts' and (select private.is_admin()));
