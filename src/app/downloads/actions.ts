"use server";

import { createServerSupabase } from "@/lib/supabase/server";
import { isPremiumActive } from "@/lib/premium";

export type DownloadSource =
  | { ok: true; src: string; title: string; subtitle: string; audioDelayMs: number; referer: string }
  | { ok: false; error: string; premium?: boolean };

/** Só devolve o link do vídeo para quem é Premium ativo (o banco também confere). */
export async function getDownloadSource(titleId: string, episodeId: string | null): Promise<DownloadSource> {
  const sb = await createServerSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return { ok: false, error: "Entre na sua conta para baixar." };

  const { data: prof } = await sb.from("profiles").select("premium_until").eq("id", auth.user.id).maybeSingle();
  if (!isPremiumActive(prof?.premium_until)) return { ok: false, error: "Downloads são só para assinantes Premium.", premium: true };

  const { data: t } = await sb
    .from("titles")
    .select("title, audio_delay_ms")
    .eq("id", titleId)
    .maybeSingle();
  if (!t) return { ok: false, error: "Título não encontrado." };

  let subtitle = "";
  let delay = t.audio_delay_ms ?? 0;
  if (episodeId) {
    const { data: ep } = await sb
      .from("episodes")
      .select("name, episode_number, audio_delay_ms, seasons(season_number)")
      .eq("id", episodeId)
      .maybeSingle();
    if (!ep) return { ok: false, error: "Episódio não encontrado." };
    const season = (ep as unknown as { seasons: { season_number: number } | null }).seasons?.season_number ?? 1;
    subtitle = `T${season} E${ep.episode_number} · ${ep.name}`;
    delay = ep.audio_delay_ms ?? 0;
  }

  const q = sb.from("video_sources").select("url, format");
  const { data: source } = await (episodeId ? q.eq("episode_id", episodeId) : q.eq("title_id", titleId)).maybeSingle();
  if (!source) return { ok: false, error: "Este vídeo ainda não está disponível." };
  if (source.format !== "hls" || !source.url.startsWith("https://")) {
    return { ok: false, error: "Este vídeo não está disponível para download." };
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://cinebox-oficial.vercel.app";
  return { ok: true, src: source.url, title: t.title, subtitle, audioDelayMs: delay, referer: site };
}
