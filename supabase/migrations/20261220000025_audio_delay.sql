-- Atraso de áudio por filme/episódio (ms), para corrigir vídeos com som adiantado em relação à imagem
alter table public.titles add column audio_delay_ms integer not null default 0 check (audio_delay_ms between 0 and 3000);
alter table public.episodes add column audio_delay_ms integer not null default 0 check (audio_delay_ms between 0 and 3000);
