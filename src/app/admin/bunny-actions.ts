"use server";

import { createHash } from "node:crypto";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { bunnyConfig } from "@/lib/bunny";
import { createServerSupabase } from "@/lib/supabase/server";

export type BunnyUploadTicket = {
  videoId: string;
  libraryId: string;
  expire: number;
  signature: string;
  playbackUrl: string;
};

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cria o vídeo vazio na Bunny e devolve uma assinatura temporária (24 h) para enviar só esse vídeo. */
export async function createBunnyUpload(title: string): Promise<{ ok: true; ticket: BunnyUploadTicket } | { ok: false; error: string }> {
  await requireAdmin();
  const cfg = bunnyConfig();
  if (!cfg) return { ok: false, error: "A Bunny ainda não está configurada no servidor." };
  const name = title.trim().slice(0, 150) || "Vídeo CINEBOX";
  try {
    const res = await fetch(`https://video.bunnycdn.com/library/${cfg.libraryId}/videos`, {
      method: "POST",
      headers: { AccessKey: cfg.apiKey, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ title: name }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { ok: false, error: `A Bunny recusou o pedido (código ${res.status}). Confira a chave da biblioteca.` };
    const data = (await res.json()) as { guid?: string };
    if (!data.guid || !GUID.test(data.guid)) return { ok: false, error: "Resposta inesperada da Bunny." };
    const expire = Math.floor(Date.now() / 1000) + 24 * 3600;
    const signature = createHash("sha256").update(`${cfg.libraryId}${cfg.apiKey}${expire}${data.guid}`).digest("hex");
    return {
      ok: true,
      ticket: {
        videoId: data.guid,
        libraryId: cfg.libraryId,
        expire,
        signature,
        playbackUrl: `https://${cfg.cdnHost}/${data.guid}/playlist.m3u8`,
      },
    };
  } catch {
    return { ok: false, error: "Não foi possível falar com a Bunny agora. Tente de novo." };
  }
}

/** Situação do processamento (a Bunny converte o vídeo depois do envio). */
export async function getBunnyStatus(videoId: string): Promise<{ status: number; progress: number } | null> {
  await requireAdmin();
  const cfg = bunnyConfig();
  if (!cfg || !GUID.test(videoId)) return null;
  try {
    const res = await fetch(`https://video.bunnycdn.com/library/${cfg.libraryId}/videos/${videoId}`, {
      headers: { AccessKey: cfg.apiKey, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const d = (await res.json()) as { status?: number; encodeProgress?: number };
    return { status: d.status ?? 0, progress: d.encodeProgress ?? 0 };
  } catch {
    return null;
  }
}

/**
 * Liga um vídeo já enviado à Bunny ao filme ou episódio (substitui o vídeo anterior).
 * Só aceita endereços do CDN da própria biblioteca configurada.
 */
export async function attachBunnyVideo(
  kind: "movie" | "episode",
  id: string,
  playbackUrl: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const cfg = bunnyConfig();
  if (!cfg) return { ok: false, error: "A Bunny ainda não está configurada no servidor." };
  if (!GUID.test(id)) return { ok: false, error: "Identificador inválido." };
  let valid = false;
  try {
    const u = new URL(playbackUrl);
    valid = u.protocol === "https:" && u.hostname === cfg.cdnHost && u.pathname.endsWith("/playlist.m3u8");
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, error: "Endereço de vídeo inválido." };

  const supabase = await createServerSupabase();
  const col = kind === "movie" ? "title_id" : "episode_id";
  const { error: delErr } = await supabase.from("video_sources").delete().eq(col, id);
  if (delErr) return { ok: false, error: "Não foi possível atualizar o vídeo." };
  const { error } = await supabase
    .from("video_sources")
    .insert(kind === "movie" ? { title_id: id, url: playbackUrl, format: "hls" } : { episode_id: id, url: playbackUrl, format: "hls" });
  if (error) return { ok: false, error: "Não foi possível ligar o vídeo ao título." };
  revalidateTag("catalog", "max");
  return { ok: true };
}
