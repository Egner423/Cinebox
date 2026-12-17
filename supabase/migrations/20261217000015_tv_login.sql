-- Entrar na TV pelo celular: a TV mostra um código, o celular (já logado) libera.
-- A tabela só é acessada pela função de borda "tv-login" (chave de serviço); ninguém mais lê nem escreve.
create table if not exists public.tv_login_codes (
  code text primary key,
  secret_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'consumed')),
  user_id uuid references auth.users (id) on delete cascade,
  ip text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  approved_at timestamptz,
  consumed_at timestamptz
);
alter table public.tv_login_codes enable row level security;
revoke all on public.tv_login_codes from anon, authenticated;
create index if not exists tv_login_codes_created_idx on public.tv_login_codes (created_at);
