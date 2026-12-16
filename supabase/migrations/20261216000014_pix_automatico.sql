-- Pix automático (Mercado Pago): cobranças geradas pelo site e confirmadas pelo aviso do Mercado Pago.

create table if not exists private.integration_secrets (
  name text primary key,
  secret_hash text not null
);
revoke all on private.integration_secrets from anon, authenticated;
-- O valor do segredo NÃO fica no repositório: só o hash (SHA-256) é gravado no banco, fora das migrações.

create table if not exists public.pix_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  plan_days int not null,
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  mp_payment_id text unique,
  qr_code text,
  qr_code_base64 text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  payment_id uuid references public.payments(id) on delete set null
);
create index if not exists pix_charges_user_idx on public.pix_charges (user_id, created_at desc);
alter table public.pix_charges enable row level security;
revoke all on public.pix_charges from anon, authenticated;
grant select on public.pix_charges to authenticated;
create policy "pix_charges_select_own" on public.pix_charges
  for select to authenticated using (user_id = (select auth.uid()));

-- 1) O site (em nome do usuário logado) registra a cobrança com o preço do plano no banco.
create or replace function public.start_pix_charge(p_plan_id text)
returns jsonb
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
  if private.is_suspended(v_uid) then
    raise exception 'Conta suspensa.' using errcode = '42501';
  end if;
  select * into v_plan from public.plans where id = p_plan_id and is_active;
  if not found then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;
  if (select count(*) from public.pix_charges where user_id = v_uid and created_at > now() - interval '1 hour') >= 8 then
    raise exception 'Muitas tentativas. Tente novamente em alguns minutos.' using errcode = '23514';
  end if;
  insert into public.pix_charges (user_id, plan_id, plan_days, amount_cents)
  values (v_uid, v_plan.id, v_plan.days, v_plan.price_cents)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'amount_cents', v_plan.price_cents, 'plan_days', v_plan.days);
end;
$$;
revoke all on function public.start_pix_charge(text) from public, anon;
grant execute on function public.start_pix_charge(text) to authenticated;

-- 2) Guarda o QR Code devolvido pelo Mercado Pago (só na cobrança do próprio usuário, ainda sem QR).
create or replace function public.attach_pix_charge(
  p_charge_id uuid, p_mp_payment_id text, p_qr_code text, p_qr_base64 text, p_expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.pix_charges
     set mp_payment_id = p_mp_payment_id, qr_code = p_qr_code, qr_code_base64 = p_qr_base64, expires_at = p_expires_at
   where id = p_charge_id and user_id = auth.uid() and status = 'pending' and mp_payment_id is null;
  if not found then
    raise exception 'Cobrança inválida.' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.attach_pix_charge(uuid, text, text, text, timestamptz) from public, anon;
grant execute on function public.attach_pix_charge(uuid, text, text, text, timestamptz) to authenticated;

-- 3) Confirmação: chamada só pelo servidor do site (que já conferiu o pagamento no Mercado Pago),
--    com o segredo compartilhado. Libera o Premium uma única vez.
create or replace function public.confirm_pix_charge(
  p_charge_id uuid, p_mp_payment_id text, p_amount_cents int, p_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_c public.pix_charges%rowtype;
  v_pay uuid;
  v_until timestamptz;
begin
  select secret_hash into v_hash from private.integration_secrets where name = 'pix_webhook';
  if v_hash is null or p_secret is null
     or encode(extensions.digest(p_secret, 'sha256'), 'hex') <> v_hash then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;

  select * into v_c from public.pix_charges where id = p_charge_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_c.mp_payment_id is distinct from p_mp_payment_id then
    return jsonb_build_object('ok', false, 'reason', 'payment_mismatch');
  end if;
  if v_c.amount_cents <> p_amount_cents then
    return jsonb_build_object('ok', false, 'reason', 'amount_mismatch');
  end if;
  if v_c.status = 'paid' then
    return jsonb_build_object('ok', true, 'already', true);
  end if;

  insert into public.payments (user_id, plan_id, plan_days, amount_cents, status, receipt_path, user_note, reviewed_at)
  values (v_c.user_id, v_c.plan_id, v_c.plan_days, v_c.amount_cents, 'approved',
          'mercadopago:' || p_mp_payment_id, 'Pix automático (Mercado Pago)', now())
  returning id into v_pay;

  update public.profiles
     set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => v_c.plan_days)
   where id = v_c.user_id
  returning premium_until into v_until;

  update public.pix_charges set status = 'paid', paid_at = now(), payment_id = v_pay where id = v_c.id;
  return jsonb_build_object('ok', true, 'already', false, 'premium_until', v_until);
end;
$$;
revoke all on function public.confirm_pix_charge(uuid, text, int, text) from public;
grant execute on function public.confirm_pix_charge(uuid, text, int, text) to anon, authenticated;
