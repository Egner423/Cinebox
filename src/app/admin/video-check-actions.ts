"use server";

import { requireAdmin } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export type VideoCheckItem = { label: string; href: string; ok: boolean; detail: string };
export type VideoCheckBatch = { total: number; next: number | null; items: VideoCheckItem[] };

const BATCH = 12;

type Row = {
  id: string;
  url: string;
  format: "mp4" | "hls";
  title_id: string | null;
  titles: { title: string } | null;
  episodes: { name: string; episode_number: number; seasons: { season_number: number; title_id: string; titles: { title: string } | null } | null } | null;
};

async function probe(url: string, format: "mp4" | "hls"): Promise<{ ok: boolean; detail: string }> {
  try {
    if (!/^https:\/\//i.test(url)) return { ok: false, detail: "Endereço não é https" };
    const res = await fetch(url, {
      method: "GET",
      headers: format === "mp4" ? { Range: "bytes=0-1023" } : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (res.status >= 400) {
      await res.body?.cancel();
      return { ok: false, detail: res.status === 404 ? "Vídeo não encontrado (404)" : `Erro ${res.status}` };
    }
    if (format === "hls") {
      const text = (await res.text()).slice(0, 200);
      if (!text.startsWith("#EXTM3U")) return { ok: false, detail: "A lista de reprodução está inválida" };
    } else {
      await res.body?.cancel();
    }
    return { ok: true, detail: "OK" };
  } catch {
    return { ok: false, detail: "Não respondeu (tempo esgotado)" };
  }
}

/** Testa os links de vídeo em lotes pequenos (o app chama de novo até acabar). Somente leitura. */
export async function checkVideoBatch(offset: number): Promise<VideoCheckBatch> {
  await requireAdmin();
  const sb = await createServerSupabase();
  const start = Math.max(0, Math.floor(offset) || 0);
  const { data, count } = await sb
    .from("video_sources")
    .select(
      "id, url, format, title_id, titles(title), episodes(name, episode_number, seasons(season_number, title_id, titles(title)))",
      { count: "exact" },
    )
    .order("created_at", { ascending: true })
    .range(start, start + BATCH - 1);
  const rows = (data ?? []) as unknown as Row[];
  const items = await Promise.all(
    rows.map(async (r): Promise<VideoCheckItem> => {
      const ep = r.episodes;
      const label = ep
        ? `${ep.seasons?.titles?.title ?? "Série"} · T${ep.seasons?.season_number ?? "?"} E${ep.episode_number} · ${ep.name}`
        : (r.titles?.title ?? "Filme");
      const href = ep?.seasons ? `/admin/titulos/${ep.seasons.title_id}/episodios` : `/admin/titulos/${r.title_id}`;
      const p = await probe(r.url, r.format);
      return { label, href, ok: p.ok, detail: p.detail };
    }),
  );
  const total = count ?? 0;
  const nextOffset = start + BATCH;
  return { total, next: nextOffset < total ? nextOffset : null, items };
}
