-- Avatar do perfil (ícone + cor escolhidos de uma lista fixa; validado no servidor e no banco)
alter table public.profiles add column avatar text;
alter table public.profiles add constraint profiles_avatar_format check (avatar is null or avatar ~ '^[a-z]{2,12}-[a-z]{2,12}$');
grant update (avatar) on public.profiles to authenticated;

-- Aviso de manutenção (faixa no topo do app), editado pelo admin
insert into public.app_settings (key, value, is_public) values
  ('maintenance_on', 'false', true),
  ('maintenance_message', '', true)
on conflict (key) do nothing;
