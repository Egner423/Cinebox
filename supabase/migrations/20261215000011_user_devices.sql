-- Limite de aparelhos por conta (2). O administrador não tem limite.
-- Cada aparelho cria uma chave aleatória guardada nele mesmo (nenhum dado pessoal ou identificador do Android).
create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_key text not null check (device_key ~ '^[A-Za-z0-9-]{16,64}$'),
  name text not null default 'Aparelho' check (char_length(name) <= 80),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (user_id, device_key)
);
create index user_devices_user_idx on public.user_devices (user_id);
alter table public.user_devices enable row level security;
create policy "devices_select_own" on public.user_devices
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_devices from anon, authenticated;
grant select on public.user_devices to authenticated;

create or replace function public.register_device(p_device_key text, p_name text default 'Aparelho')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_limit constant int := 2;
  v_count int;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;
  if p_device_key is null or p_device_key !~ '^[A-Za-z0-9-]{16,64}$' then
    raise exception 'Chave de aparelho inválida.' using errcode = '22023';
  end if;
  if (select private.is_admin()) then
    return jsonb_build_object('ok', true);
  end if;

  -- aparelhos sem uso há 60 dias liberam a vaga sozinhos
  delete from public.user_devices where user_id = v_uid and last_seen < now() - interval '60 days';

  update public.user_devices set last_seen = now(), name = left(coalesce(nullif(trim(p_name), ''), name), 80)
   where user_id = v_uid and device_key = p_device_key;
  if found then
    return jsonb_build_object('ok', true);
  end if;

  select count(*) into v_count from public.user_devices where user_id = v_uid;
  if v_count >= v_limit then
    return jsonb_build_object('ok', false, 'reason', 'limit', 'limit', v_limit);
  end if;

  insert into public.user_devices (user_id, device_key, name)
  values (v_uid, p_device_key, left(coalesce(nullif(trim(p_name), ''), 'Aparelho'), 80));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.remove_device(p_device_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.user_devices where id = p_device_id and user_id = auth.uid();
$$;

create or replace function public.is_device_registered(p_device_key text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select auth.uid() is not null and (
    (select private.is_admin())
    or exists (select 1 from public.user_devices where user_id = auth.uid() and device_key = p_device_key)
  );
$$;

revoke all on function public.register_device(text, text) from public, anon;
revoke all on function public.remove_device(uuid) from public, anon;
revoke all on function public.is_device_registered(text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated;
grant execute on function public.remove_device(uuid) to authenticated;
grant execute on function public.is_device_registered(text) to authenticated;
