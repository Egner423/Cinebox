-- ===== Marcar como assistido =====
create table public.watched (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null,            -- id do episódio (séries) ou do filme
  title_id uuid not null references public.titles(id) on delete cascade,
  watched_at timestamptz not null default now(),
  primary key (user_id, target_id)
);
alter table public.watched enable row level security;
create policy "watched_select_own" on public.watched for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.watched from anon, authenticated;
grant select on public.watched to authenticated;

create or replace function public.set_watched(p_title_id uuid, p_episode_id uuid, p_value boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_target uuid := coalesce(p_episode_id, p_title_id);
begin
  if v_uid is null then raise exception 'Faça login para continuar.' using errcode = '28000'; end if;
  if not exists (select 1 from public.titles where id = p_title_id) then raise exception 'Título inválido.' using errcode = '22023'; end if;
  if p_episode_id is not null and not exists (select 1 from public.episodes where id = p_episode_id) then
    raise exception 'Episódio inválido.' using errcode = '22023';
  end if;
  if p_value then
    insert into public.watched (user_id, target_id, title_id) values (v_uid, v_target, p_title_id) on conflict do nothing;
  else
    delete from public.watched where user_id = v_uid and target_id = v_target;
  end if;
end $$;
revoke all on function public.set_watched(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_watched(uuid, uuid, boolean) to authenticated;

-- Ao terminar de assistir (>= 95%), marca sozinho
create or replace function public.mark_watched_on_complete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.completed then
    insert into public.watched (user_id, target_id, title_id)
    values (new.user_id, coalesce(new.episode_id, new.title_id), new.title_id)
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger watch_history_mark_watched
  after insert or update of completed, episode_id on public.watch_history
  for each row execute function public.mark_watched_on_complete();
revoke all on function public.mark_watched_on_complete() from public, anon, authenticated;

insert into public.watched (user_id, target_id, title_id)
select user_id, coalesce(episode_id, title_id), title_id from public.watch_history where completed
on conflict do nothing;

-- ===== Chat de suporte =====
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','closed')),
  admin_unread boolean not null default false,
  user_unread boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, status);
create index support_tickets_admin_idx on public.support_tickets (status, last_message_at desc);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender text not null check (sender in ('user','admin')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
create policy "support_tickets_select" on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "support_messages_select" on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and (t.user_id = (select auth.uid()) or (select private.is_admin()))));
revoke all on public.support_tickets, public.support_messages from anon, authenticated;
grant select on public.support_tickets, public.support_messages to authenticated;

create or replace function public.support_send(p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_ticket uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  if v_uid is null then raise exception 'Faça login para continuar.' using errcode = '28000'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 then raise exception 'Mensagem inválida.' using errcode = '22023'; end if;
  if (select count(*) from public.support_messages m join public.support_tickets t on t.id = m.ticket_id
       where t.user_id = v_uid and m.sender = 'user' and m.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Muitas mensagens em pouco tempo. Aguarde um pouco.' using errcode = '54000';
  end if;
  select id into v_ticket from public.support_tickets where user_id = v_uid and status = 'open' order by created_at desc limit 1;
  if v_ticket is null then
    insert into public.support_tickets (user_id) values (v_uid) returning id into v_ticket;
  end if;
  insert into public.support_messages (ticket_id, sender, body) values (v_ticket, 'user', v_body);
  update public.support_tickets set admin_unread = true, user_unread = false, last_message_at = now() where id = v_ticket;
  return v_ticket;
end $$;

create or replace function public.support_user_read()
returns void language sql security definer set search_path = '' as $$
  update public.support_tickets set user_unread = false where user_id = auth.uid() and user_unread;
$$;

create or replace function public.support_reply(p_ticket uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  if not (select private.is_admin()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 1000 then raise exception 'Mensagem inválida.' using errcode = '22023'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (p_ticket, 'admin', v_body);
  update public.support_tickets set user_unread = true, admin_unread = false, status = 'open', last_message_at = now() where id = p_ticket;
end $$;

create or replace function public.support_admin_set(p_ticket uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_status not in ('open','closed','read') then raise exception 'Estado inválido.' using errcode = '22023'; end if;
  if p_status = 'read' then
    update public.support_tickets set admin_unread = false where id = p_ticket;
  else
    update public.support_tickets set status = p_status, admin_unread = false where id = p_ticket;
  end if;
end $$;

create or replace function public.support_unread_summary()
returns jsonb language sql security definer stable set search_path = '' as $$
  select jsonb_build_object(
    'admin', case when (select private.is_admin()) then (select count(*) from public.support_tickets where admin_unread) else 0 end,
    'user', (select count(*) from public.support_tickets where user_id = auth.uid() and user_unread));
$$;

revoke all on function public.support_send(text), public.support_user_read(), public.support_reply(uuid, text),
  public.support_admin_set(uuid, text), public.support_unread_summary() from public, anon;
grant execute on function public.support_send(text), public.support_user_read(), public.support_reply(uuid, text),
  public.support_admin_set(uuid, text), public.support_unread_summary() to authenticated;
