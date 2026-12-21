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

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Alguns animes vêm no TMDB com todos os episódios numa temporada só (ordem "absoluta").
 * O TMDB também guarda "grupos de episódios" com a divisão real em temporadas (tipo TV, Produção ou DVD).
 * Se houver um grupo que divide em MAIS temporadas e cobre praticamente os mesmos episódios, usamos ele.
 */
async function seasonsFromEpisodeGroup(token: string, id: number, defaultSeasons: number, defaultEpisodes: number): Promise<TmdbSeason[] | null> {
  const list = await tmdbGet<{ results?: Array<{ id: string; type: number; episode_count: number; group_count: number }> }>(`/tv/${id}/episode_groups`, token);
  const tol = Math.max(3, Math.round(defaultEpisodes * 0.1));
  const pref = [7, 6, 3];
  const cands = (list.results ?? [])
    .filter((g) => pref.includes(g.type) && g.group_count > defaultSeasons && Math.abs(g.episode_count - defaultEpisodes) <= tol)
    .sort((x, y) => pref.indexOf(x.type) - pref.indexOf(y.type) || Math.abs(x.episode_count - defaultEpisodes) - Math.abs(y.episode_count - defaultEpisodes));
  if (cands.length === 0) return null;
  const detail = await tmdbGet<{
    groups?: Array<{ name?: string; order?: number; episodes?: Array<Record<string, unknown>> }>;
  }>(`/tv/episode_group/${cands[0].id}?language=pt-BR`, token);
  const today = todayIso();
  const groups = (detail.groups ?? [])
    .filter((g) => (g.order ?? 1) !== 0 && !/special|especia/i.test(g.name ?? ""))
    .sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
  if (groups.length <= defaultSeasons) return null;
  const out: TmdbSeason[] = [];
  groups.forEach((g, gi) => {
    const eps = [...(g.episodes ?? [])].sort((x, y) => Number(x.order ?? 0) - Number(y.order ?? 0));
    const episodes = eps
      .map((e, i) => ({ e, num: i + 1 }))
      .filter(({ e }) => typeof e.air_date === "string" && e.air_date && e.air_date <= today)
      .map(({ e, num }) => ({
        episode_number: num,
        name: String(e.name ?? "").trim().slice(0, 200) || `Episódio ${num}`,
        synopsis: String(e.overview ?? "").trim().slice(0, 5000) || null,
        duration_minutes: Number(e.runtime) > 0 ? Math.round(Number(e.runtime)) : null,
        still: (e.still_path as string | null) ?? null,
      }));
    const raw = (g.name ?? "").trim();
    const generic = !raw || /^(season|temporada)\s*\d+$/i.test(raw);
    out.push({ season_number: gi + 1, name: generic ? `Temporada ${gi + 1}` : raw.slice(0, 100), episodes });
  });
  const result = out.filter((x) => x.episodes.length > 0);
  return result.length > defaultSeasons ? result : null;
}

/** Temporadas e episódios já lançados de uma série (sem a temporada 0, "Especiais"). */
export async function getSeriesSeasons(token: string, id: number): Promise<TmdbSeason[]> {
  const show = await tmdbGet<{ seasons?: Array<{ season_number: number; episode_count?: number }> }>(`/tv/${id}?language=pt-BR`, token);
  const real = (show.seasons ?? []).filter((x) => Number.isInteger(x.season_number) && x.season_number >= 1);
  try {
    const grouped = await seasonsFromEpisodeGroup(
      token,
      id,
      real.length,
      real.reduce((n, x) => n + (x.episode_count ?? 0), 0),
    );
    if (grouped) return grouped;
  } catch {
    /* sem grupos: segue com as temporadas padrão do TMDB */
  }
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

/** Saga (coleção do TMDB) a que um filme pertence, se houver. Só filmes têm isso no TMDB. */
export async function getMovieSaga(token: string, id: number): Promise<{ id: number; name: string } | null> {
  try {
    const d = await tmdbGet<{ belongs_to_collection?: { id: number; name: string } | null }>(`/movie/${id}?language=pt-BR`, token);
    const c = d.belongs_to_collection;
    if (!c) return null;
    const name = c.name.replace(/\s*[-–]\s*Cole[cç][aã]o\s*$/i, "").replace(/\s+Collection\s*$/i, "").trim();
    return { id: c.id, name: name || c.name };
  } catch {
    return null;
  }
}
