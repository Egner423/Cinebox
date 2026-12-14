-- Permite ao administrador definir uma nova senha para um usuário que perdeu a dele.
-- Só o admin consegue chamar; não funciona para a conta do próprio administrador.
-- A senha é gravada já criptografada (bcrypt), no mesmo formato usado pelo Supabase Auth,
-- e todas as sessões abertas do usuário são encerradas.
create or replace function public.admin_reset_user_password(p_user_id uuid, p_new_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_new_password is null or length(p_new_password) < 8 or length(p_new_password) > 72 then
    raise exception 'A senha deve ter de 8 a 72 caracteres.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and role <> 'admin') then
    raise exception 'Usuário não encontrado.' using errcode = '22023';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
end;
$$;

revoke all on function public.admin_reset_user_password(uuid, text) from public, anon;
grant execute on function public.admin_reset_user_password(uuid, text) to authenticated;
