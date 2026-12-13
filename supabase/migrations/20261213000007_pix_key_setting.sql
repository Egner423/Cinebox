-- Chave Pix: cadastrada somente pelo administrador (RLS de app_settings já limita a escrita ao admin).
-- A linha nasce VAZIA de propósito: nenhuma chave é inventada. Só usuários logados conseguem ler.
insert into public.app_settings (key, value, is_public)
values ('pix_key', '', false)
on conflict (key) do nothing;
