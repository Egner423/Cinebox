-- CINEBOX: planos Premium, pagamentos manuais, configurações e administrador único.
-- A conta administrativa NÃO é criada aqui (nenhuma senha vive no repositório).
-- Veja docs/ADMIN_SETUP.md para o procedimento seguro.

-- Perfis: usuário, vencimento do Premium e bloqueio
alter table public.profiles
  add column username text,
  add column premium_until timestamptz,
  add column is_blocked boolean not null default false;

create unique index profiles_username_uidx on public.profiles (lower(username)) where username is not null;
-- No máximo UMA conta com role = 'admin' em todo o banco.
create unique index profiles_single_admin_uidx on public.profiles ((true)) where role = 'admin';

-- Usuários nunca criam nem apagam perfis pela API (o perfil nasce por gatilho).
revoke insert, delete on public.profiles from anon, authenticated;

-- E-mails do domínio reservado só podem ser criados no procedimento de configuração do admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(new.email) like '%@admin.cinebox.local'
     and coalesce(current_setting('app.bootstrap_admin', true), '') <> 'on' then
    raise exception 'Este e-mail é reservado.' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Planos
create table public.plans (
  id text primary key,
  name text not null,
  days int not null check (days > 0),
  price_cents int not null check (price_cents > 0),
  sort_order int not null default 0,
  is_active boolean not null default true
);

insert into public.plans (id, name, days, price_cents, sort_order) values
  ('7d',   '7 dias',   7,   900,   1),
  ('30d',  '30 dias',  30,  2500,  2),
  ('365d', '365 dias', 365, 22000, 3);

alter table public.plans enable row level security;
create policy "plans_select" on public.plans
  for select to anon, authenticated using (is_active or (select private.is_admin()));
create policy "plans_admin_insert" on public.plans
  for insert to authenticated with check ((select private.is_admin()));
create policy "plans_admin_update" on public.plans
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "plans_admin_delete" on public.plans
  for delete to authenticated using ((select private.is_admin()));

-- Configurações do aplicativo (editáveis pelo admin)
create table public.app_settings (
  key text primary key,
  value text not null default '',
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value, is_public) values
  ('app_name', 'CINEBOX', true),
  ('support_contact', '', true),
  ('payment_instructions', '', false);

alter table public.app_settings enable row level security;
create policy "settings_select_public" on public.app_settings
  for select to anon using (is_public);
create policy "settings_select_authenticated" on public.app_settings
  for select to authenticated using (true);
create policy "settings_admin_insert" on public.app_settings
  for insert to authenticated with check ((select private.is_admin()));
create policy "settings_admin_update" on public.app_settings
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "settings_admin_delete" on public.app_settings
  for delete to authenticated using ((select private.is_admin()));

create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- Pagamentos manuais
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  plan_days int not null,
  amount_cents int not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  receipt_path text not null,
  user_note text,
  reject_reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);
create index payments_plan_idx on public.payments (plan_id);
create index payments_reviewed_by_idx on public.payments (reviewed_by);

alter table public.payments enable row level security;
-- Só leitura pela API. Criar e analisar pagamentos é feito apenas pelas funções abaixo.
create policy "payments_select_own_or_admin" on public.payments
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
revoke insert, update, delete, truncate on public.payments from anon, authenticated;
revoke all on public.plans, public.app_settings from anon;
grant select on public.plans, public.app_settings to anon;

-- O usuário pede o Premium: o valor vem SEMPRE da tabela de planos, nunca do navegador.
create or replace function public.request_payment(p_plan_id text, p_receipt_path text, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans%rowtype;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = '28000';
  end if;

  select * into v_plan from public.plans where id = p_plan_id and is_active;
  if not found then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;

  if p_receipt_path is null
     or split_part(p_receipt_path, '/', 1) <> v_uid::text
     or not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_receipt_path) then
    raise exception 'Envie o comprovante antes de solicitar.' using errcode = '22023';
  end if;

  if (select count(*) from public.payments where user_id = v_uid and status = 'pending') >= 3 then
    raise exception 'Você já tem pagamentos aguardando análise.' using errcode = '23514';
  end if;

  insert into public.payments (user_id, plan_id, plan_days, amount_cents, receipt_path, user_note)
  values (v_uid, v_plan.id, v_plan.days, v_plan.price_cents, p_receipt_path, nullif(left(p_note, 500), ''))
  returning id into v_id;

  return v_id;
end;
$$;

-- O administrador aprova ou recusa. Só aprovar ativa/estende o Premium.
-- Renovar antes do vencimento soma o novo período ao tempo que ainda resta.
create or replace function public.review_payment(p_payment_id uuid, p_approve boolean, p_reason text default null)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.payments%rowtype;
  v_until timestamptz;
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;

  select * into v_pay from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Pagamento não encontrado.' using errcode = '22023';
  end if;
  if v_pay.status <> 'pending' then
    raise exception 'Este pagamento já foi analisado.' using errcode = '23514';
  end if;

  if p_approve then
    update public.profiles
    set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => v_pay.plan_days)
    where id = v_pay.user_id
    returning premium_until into v_until;

    update public.payments
    set status = 'approved', reviewed_at = now(), reviewed_by = auth.uid()
    where id = v_pay.id;
  else
    update public.payments
    set status = 'rejected', reject_reason = nullif(left(p_reason, 300), ''),
        reviewed_at = now(), reviewed_by = auth.uid()
    where id = v_pay.id;
  end if;

  return v_until;
end;
$$;

revoke all on function public.request_payment(text, text, text) from public, anon;
revoke all on function public.review_payment(uuid, boolean, text) from public, anon;
grant execute on function public.request_payment(text, text, text) to authenticated;
grant execute on function public.review_payment(uuid, boolean, text) to authenticated;
