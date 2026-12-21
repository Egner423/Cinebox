/**
 * Busca a abertura de um episódio no TheIntroDB (banco comunitário de marcações; só tem horários, não vídeos).
 * Devolve segundos, ou null se não houver dado confiável.
 */
const BASE = "https://api.theintrodb.org/v4";

type Seg = { start_ms?: number | null; end_ms?: number | null; startMs?: number | null; endMs?: number | null };

function pickSegments(j: unknown): Seg[] {
  const o = j as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return [];
  const direct = o.intro ?? (o.data as Record<string, unknown> | undefined)?.intro ?? (o.segments as Record<string, unknown> | undefined)?.intro;
  return Array.isArray(direct) ? (direct as Seg[]) : [];
}

export type IntroResult = { status: "ok"; start: number; end: number } | { status: "none" } | { status: "error"; detail: string };

/** TVDB é o identificador preferido do serviço (mais rápido); o TMDB funciona, mas é resolvido por lá e demora mais. */
export async function fetchIntro(ids: { tvdbId?: number | null; tmdbId?: number | null }, season: number, episode: number): Promise<IntroResult> {
  const q = ids.tvdbId ? `tvdbId=${ids.tvdbId}` : ids.tmdbId ? `tmdbId=${ids.tmdbId}` : "";
  if (!q) return { status: "error", detail: "sem ID" };
  const url = `${BASE}/media?${q}&season=${season}&episode=${episode}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "CINEBOX", Accept: "application/json" }, signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (res.status === 404) return { status: "none" };
    if (!res.ok) return { status: "error", detail: `HTTP ${res.status}` };
    const segs = pickSegments(await res.json());
    for (const s of segs) {
      const startMs = s.start_ms ?? s.startMs ?? 0; // vazio = começa no início do vídeo
      const endMs = s.end_ms ?? s.endMs;
      if (typeof endMs !== "number" || typeof startMs !== "number") continue;
      const start = Math.max(0, Math.round(startMs / 1000));
      const end = Math.round(endMs / 1000);
      // Só aceita aberturas com tamanho razoável (15 s a 4 min).
      if (end - start >= 15 && end - start <= 240 && end <= 1800) return { status: "ok", start, end };
    }
    return { status: "none" };
  } catch (e) {
    return { status: "error", detail: e instanceof Error ? e.name : "falha" };
  }
}

/** ID do TVDB da série, a partir do TMDB. */
export async function tvdbIdFromTmdb(token: string, tmdbId: number): Promise<number | null> {
  try {
    const res = await fetch(`https://api.themoviedb.org/3/tv/${tmdbId}/external_ids`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { tvdb_id?: number | null };
    return typeof j.tvdb_id === "number" ? j.tvdb_id : null;
  } catch {
    return null;
  }
}
