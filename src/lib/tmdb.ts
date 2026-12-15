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
  };
}
