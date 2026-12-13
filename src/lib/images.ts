import { supabaseUrl } from "@/lib/env";
import type { TitleRow } from "@/lib/database.types";

type ImageFields = Pick<
  TitleRow,
  "poster_path" | "banner_path" | "tmdb_poster_path" | "tmdb_backdrop_path"
>;

export const POSTERS_BUCKET = "posters";
export const BANNERS_BUCKET = "banners";

export function storageUrl(bucket: string, path: string) {
  return `${supabaseUrl()}/storage/v1/object/public/${bucket}/${path}`;
}

/** Capa vertical: o arquivo enviado pelo admin tem prioridade sobre o TMDB. */
export function posterUrl(t: Partial<ImageFields>, tmdbSize: "w342" | "w500" | "w780" = "w500") {
  if (t.poster_path) return storageUrl(POSTERS_BUCKET, t.poster_path);
  if (t.tmdb_poster_path) return `https://image.tmdb.org/t/p/${tmdbSize}${t.tmdb_poster_path}`;
  return null;
}

/** Banner horizontal; se não houver, usa a capa como alternativa. */
export function bannerUrl(t: Partial<ImageFields>, tmdbSize: "w780" | "w1280" = "w1280") {
  if (t.banner_path) return storageUrl(BANNERS_BUCKET, t.banner_path);
  if (t.tmdb_backdrop_path) return `https://image.tmdb.org/t/p/${tmdbSize}${t.tmdb_backdrop_path}`;
  return null;
}
