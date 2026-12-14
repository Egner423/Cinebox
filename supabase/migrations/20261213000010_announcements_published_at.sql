-- 1) Avisos e novidades (o admin escreve; todos leem os ativos)
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index announcements_active_idx on public.announcements (created_at desc) where is_active;
alter table public.announcements enable row level security;
create policy "announcements_select_active" on public.announcements
  for select to anon, authenticated using (is_active or (select private.is_admin()));
create policy "announcements_admin_insert" on public.announcements
  for insert to authenticated with check ((select private.is_admin()));
create policy "announcements_admin_update" on public.announcements
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "announcements_admin_delete" on public.announcements
  for delete to authenticated using ((select private.is_admin()));
revoke all on public.announcements from anon;
grant select on public.announcements to anon;
revoke truncate on public.announcements from authenticated;

-- 2) Data em que o título foi PUBLICADO (base das notificações de filme novo)
alter table public.titles add column published_at timestamptz;
update public.titles set published_at = created_at where is_published and published_at is null;
create or replace function public.set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not coalesce(old.is_published, false)) then
    new.published_at = now();
  end if;
  return new;
end;
$$;
create trigger titles_set_published_at
  before insert or update on public.titles
  for each row execute function public.set_published_at();
create index titles_published_at_idx on public.titles (published_at desc) where is_published;
