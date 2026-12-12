# Conta administrativa do CINEBOX

Existe **uma única** conta administrativa (usuário `RAGNAROK09`). Isso é garantido pelo banco:

- um índice único impede que exista mais de uma linha com `role = 'admin'`;
- usuários comuns não têm permissão de alterar o campo `role` (nem por API, nem por tela);
- toda função do painel (`review_payment`, `admin_stats`, `admin_list_users`, etc.) confere
  `private.is_admin()` **dentro do banco**; esconder o botão na tela não é a proteção;
- o domínio de e-mail `@admin.cinebox.local` é reservado e não pode ser usado em cadastros.

## Como a conta foi criada

Por um procedimento único, executado direto no banco (SQL Editor do Supabase), **fora do repositório**.
A senha nunca é gravada em arquivo, em migration nem no GitHub: o banco guarda apenas o hash (bcrypt).

Modelo do procedimento (substitua `<SENHA>` na hora de executar e **não salve** o comando preenchido):

```sql
do $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := 'ragnarok09@admin.cinebox.local';
begin
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'Já existe um administrador.';
  end if;
  perform set_config('app.bootstrap_admin', 'on', true);

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt('<SENHA>', extensions.gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', '{"display_name":"RAGNAROK09"}', now(), now(),
    '', '', '', '', '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now());

  update public.profiles set role = 'admin', username = 'RAGNAROK09', display_name = 'RAGNAROK09'
  where id = v_id;
end $$;
```

## Como entrar

Na tela **Entrar**, digite o usuário `RAGNAROK09` (sem `@`) e a senha. O app converte o usuário para o
e-mail interno reservado. O painel fica em `/admin`.

## Trocar a senha

Painel administrativo > **Segurança**. A troca pede a senha atual. **Troque a senha inicial no primeiro acesso.**

## Se perder a senha

No SQL Editor do Supabase, defina uma nova (o hash é gerado pelo próprio banco):

```sql
update auth.users
set encrypted_password = extensions.crypt('<NOVA_SENHA>', extensions.gen_salt('bf', 10))
where email = 'ragnarok09@admin.cinebox.local';
```
