// Tipos do banco (espelham o esquema em supabase/migrations).
// Para regenerar: use o MCP do Supabase (generate_typescript_types) ou `supabase gen types`.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type FK<N extends string, C extends string, T extends string> = {
  foreignKeyName: N;
  columns: [C];
  isOneToOne: false;
  referencedRelation: T;
  referencedColumns: ["id"];
};

type Table<R, Required extends keyof R, Rel extends readonly unknown[] = []> = {
  Row: R;
  Insert: Partial<R> & Pick<R, Required>;
  Update: Partial<R>;
  Relationships: Rel;
  ComputedFields: never;
};

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
};

export type TitleRow = {
  id: string;
  kind: "movie" | "series";
  title: string;
  slug: string;
  synopsis: string | null;
  release_year: number | null;
  duration_minutes: number | null;
  age_rating: string | null;
  tmdb_id: number | null;
  poster_path: string | null;
  banner_path: string | null;
  tmdb_poster_path: string | null;
  tmdb_backdrop_path: string | null;
  has_video: boolean;
  is_published: boolean;
  is_featured: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SeasonRow = {
  id: string;
  title_id: string;
  season_number: number;
  name: string | null;
  created_at: string;
};

export type EpisodeRow = {
  id: string;
  season_id: string;
  episode_number: number;
  name: string;
  synopsis: string | null;
  duration_minutes: number | null;
  still_path: string | null;
  created_at: string;
};

export type VideoSourceRow = {
  id: string;
  title_id: string | null;
  episode_id: string | null;
  url: string;
  format: "mp4" | "hls";
  created_at: string;
};

export type ProfileRow = {
  id: string;
  display_name: string | null;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
};

export type MyListRow = { user_id: string; title_id: string; added_at: string };

export type WatchHistoryRow = {
  user_id: string;
  title_id: string;
  episode_id: string | null;
  position_seconds: number;
  duration_seconds: number | null;
  completed: boolean;
  updated_at: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      categories: Table<CategoryRow, "name" | "slug">;
      titles: Table<TitleRow, "kind" | "title" | "slug">;
      title_categories: Table<
        { title_id: string; category_id: string },
        "title_id" | "category_id",
        [
          FK<"title_categories_title_id_fkey", "title_id", "titles">,
          FK<"title_categories_category_id_fkey", "category_id", "categories">,
        ]
      >;
      seasons: Table<
        SeasonRow,
        "title_id" | "season_number",
        [FK<"seasons_title_id_fkey", "title_id", "titles">]
      >;
      episodes: Table<
        EpisodeRow,
        "season_id" | "episode_number" | "name",
        [FK<"episodes_season_id_fkey", "season_id", "seasons">]
      >;
      video_sources: Table<
        VideoSourceRow,
        "url" | "format",
        [
          FK<"video_sources_title_id_fkey", "title_id", "titles">,
          FK<"video_sources_episode_id_fkey", "episode_id", "episodes">,
        ]
      >;
      profiles: Table<ProfileRow, "id">;
      my_list: Table<
        MyListRow,
        "user_id" | "title_id",
        [FK<"my_list_title_id_fkey", "title_id", "titles">]
      >;
      watch_history: Table<
        WatchHistoryRow,
        "user_id" | "title_id",
        [
          FK<"watch_history_title_id_fkey", "title_id", "titles">,
          FK<"watch_history_episode_id_fkey", "episode_id", "episodes">,
        ]
      >;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
