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

export async function fetchIntro(tmdbId: number, season: number, episode: number): Promise<{ start: number; end: number } | null> {
  const url = `${BASE}/media?tmdbId=${tmdbId}&season=${season}&episode=${episode}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "CINEBOX", Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) return null;
    const segs = pickSegments(await res.json());
    for (const s of segs) {
      const startMs = s.start_ms ?? s.startMs ?? 0; // vazio = começa no início do vídeo
      const endMs = s.end_ms ?? s.endMs;
      if (typeof endMs !== "number" || typeof startMs !== "number") continue;
      const start = Math.max(0, Math.round(startMs / 1000));
      const end = Math.round(endMs / 1000);
      // Só aceita aberturas com tamanho razoável (15 s a 4 min).
      if (end - start >= 15 && end - start <= 240 && end <= 1800) return { start, end };
    }
  } catch {
    /* sem resposta: segue sem marcação */
  }
  return null;
}
