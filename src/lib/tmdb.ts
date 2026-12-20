// Consulta ao TMDB (só metadados e imagens; nunca vídeo). Usado apenas no servidor, pelo admin.

export type TmdbKind = "movie" | "series";

export type TmdbDetails = {
  tmdb_id: number;
  title: string;
  synopsis: string;
  release_year: number | null;
  duration_minutes: number | null;
  poster: string | null;
  backdrop: string | null;
  genres: string[];
  is_anime: boolean;
};

const path = (kind: TmdbKind) => (kind === "series" ? "tv" : "movie");

async function tmdbGet<T>(p: string, token: string): Promise<T> {
  const res = await fetch(`https://api.themoviedb.org/3${p}`, {
    headers: { Authorization: `Bearer ${token}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return (await res.json()) as T;
}

/** "Matrix (1999)" → { name: "Matrix", year: 1999 }. O ano só vale entre parênteses ou colchetes ("Wonder Woman 1984" é o nome inteiro). */
export function parseLine(raw: string): { name: string; year: number | null } | null {
  const line = raw.replace(/\s+/g, " ").trim();
  if (line.length < 2) return null;
  const m = line.match(/^(.*?)\s*[([]\s*((?:19|20)\d{2})\s*[)\]]$/);
  if (m && m[1].trim().length >= 2) return { name: m[1].trim().slice(0, 100), year: Number(m[2]) };
  return { name: line.slice(0, 100), year: null };
}

export async function findBestId(token: string, kind: TmdbKind, name: string, year: number | null): Promise<number | null> {
  const yearParam = year ? `&${kind === "series" ? "first_air_date_year" : "year"}=${year}` : "";
  const data = await tmdbGet<{ results?: Array<{ id: number }> }>(
    `/search/${path(kind)}?language=pt-BR&include_adult=false&query=${encodeURIComponent(name)}${yearParam}`,
    token,
  );
  const id = data.results?.[0]?.id;
  return typeof id === "number" ? id : null;
}

/** Anime = animação (gênero 16 do TMDB) de origem japonesa. */
export function isAnime(d: Record<string, unknown>): boolean {
  const animation = Array.isArray(d.genres) && (d.genres as Array<{ id?: number }>).some((g) => g.id === 16);
  const jp = d.original_language === "ja" || (Array.isArray(d.origin_country) && (d.origin_country as string[]).includes("JP"));
  return animation && jp;
}

export async function getDetails(token: string, kind: TmdbKind, id: number): Promise<TmdbDetails> {
  const d = await tmdbGet<Record<string, unknown>>(`/${path(kind)}/${id}?language=pt-BR`, token);
  const date = String(d.release_date ?? d.first_air_date ?? "");
  const runtime = Number(d.runtime ?? (Array.isArray(d.episode_run_time) ? d.episode_run_time[0] : 0)) || null;
  return {
    tmdb_id: Number(d.id),
    title: String(d.title ?? d.name ?? "").trim(),
    synopsis: String(d.overview ?? "").trim(),
    release_year: date ? Number(date.slice(0, 4)) || null : null,
    duration_minutes: runtime,
    poster: (d.poster_path as string | null) ?? null,
    backdrop: (d.backdrop_path as string | null) ?? null,
    genres: Array.isArray(d.genres) ? (d.genres as Array<{ name: string }>).map((g) => g.name) : [],
    is_anime: isAnime(d),
  };
}

export type TmdbSeason = {
  season_number: number;
  name: string | null;
  episodes: { episode_number: number; name: string; synopsis: string | null; duration_minutes: number | null; still: string | null }[];
};

/** Temporadas e episódios já lançados de uma série (sem a temporada 0, "Especiais"). */
export async function getSeriesSeasons(token: string, id: number): Promise<TmdbSeason[]> {
  const show = await tmdbGet<{ seasons?: Array<{ season_number: number }> }>(`/tv/${id}?language=pt-BR`, token);
  const numbers = (show.seasons ?? []).map((x) => x.season_number).filter((n) => Number.isInteger(n) && n >= 1);
  const today = new Date().toISOString().slice(0, 10);
  const out = await Promise.all(
    numbers.map(async (n) => {
      const d = await tmdbGet<{ name?: string; episodes?: Array<Record<string, unknown>> }>(`/tv/${id}/season/${n}?language=pt-BR`, token);
      const seen = new Set<number>();
      const episodes = (d.episodes ?? [])
        .filter((e) => typeof e.air_date === "string" && e.air_date && e.air_date <= today)
        .map((e) => {
          const num = Number(e.episode_number);
          return {
            episode_number: num,
            name: String(e.name ?? "").trim().slice(0, 200) || `Episódio ${num}`,
            synopsis: String(e.overview ?? "").trim().slice(0, 5000) || null,
            duration_minutes: Number(e.runtime) > 0 ? Math.round(Number(e.runtime)) : null,
            still: (e.still_path as string | null) ?? null,
          };
        })
        .filter((e) => Number.isInteger(e.episode_number) && e.episode_number >= 1 && e.episode_number < 10000 && !seen.has(e.episode_number) && seen.add(e.episode_number))
        .sort((a, b) => a.episode_number - b.episode_number);
      return { season_number: n, name: d.name?.trim() ? d.name.trim().slice(0, 100) : null, episodes } satisfies TmdbSeason;
    }),
  );
  return out.filter((x) => x.episodes.length > 0).sort((a, b) => a.season_number - b.season_number);
}
