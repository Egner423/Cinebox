import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { isAnime } from "@/lib/tmdb";

/**
 * Busca no TMDB só para o administrador. O token fica no servidor (TMDB_ACCESS_TOKEN)
 * e nunca vai para o navegador. O TMDB fornece apenas dados e imagens, nunca vídeo.
 */
export const dynamic = "force-dynamic";

type Search = { results?: Array<Record<string, unknown>> };

async function tmdb<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`https://api.themoviedb.org/3${path}`, {
    headers: { Authorization: `Bearer ${token}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return (await res.json()) as T;
}

export async function GET(request: Request) {
  const profile = await getProfile();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "A integração com o TMDB ainda não foi configurada (falta a chave TMDB_ACCESS_TOKEN)." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") === "series" ? "tv" : "movie";
  try {
    const id = url.searchParams.get("id");
    if (id) {
      if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ error: "ID inválido." }, { status: 400 });
      const d = await tmdb<Record<string, unknown>>(`/${kind}/${id}?language=pt-BR`, token);
      const date = String(d.release_date ?? d.first_air_date ?? "");
      const runtime = Number(d.runtime ?? (Array.isArray(d.episode_run_time) ? d.episode_run_time[0] : 0)) || null;
      return NextResponse.json({
        tmdb_id: Number(d.id),
        title: String(d.title ?? d.name ?? ""),
        synopsis: String(d.overview ?? ""),
        release_year: date ? Number(date.slice(0, 4)) : null,
        duration_minutes: runtime,
        poster: (d.poster_path as string | null) ?? null,
        backdrop: (d.backdrop_path as string | null) ?? null,
        genres: Array.isArray(d.genres) ? (d.genres as Array<{ name: string }>).map((g) => g.name) : [],
        is_anime: isAnime(d),
      });
    }

    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    if (q.length < 2) return NextResponse.json({ results: [] });
    const data = await tmdb<Search>(`/search/${kind}?language=pt-BR&include_adult=false&query=${encodeURIComponent(q)}`, token);
    const results = (data.results ?? []).slice(0, 8).map((r) => ({
      id: Number(r.id),
      title: String(r.title ?? r.name ?? ""),
      year: String(r.release_date ?? r.first_air_date ?? "").slice(0, 4) || null,
      poster: (r.poster_path as string | null) ?? null,
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar o TMDB agora." }, { status: 502 });
  }
}
