-- Atualização obrigatória do app (o admin pode desligar em Configurações)
insert into public.app_settings (key, value, is_public) values ('update_required', 'true', true) on conflict (key) do nothing;
