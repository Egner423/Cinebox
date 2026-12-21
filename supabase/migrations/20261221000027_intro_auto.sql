-- Abertura automática (TheIntroDB): de onde veio a marcação e quando foi consultada
alter table public.episodes add column intro_source text check (intro_source in ('auto', 'manual'));
alter table public.episodes add column intro_checked_at timestamptz;
update public.episodes set intro_source = 'manual' where intro_start_s is not null;
