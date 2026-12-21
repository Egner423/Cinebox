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

export type CollectionRow = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
};

export type TitleRow = {
  audio_delay_ms: number;
  is_anime: boolean;
  collection_id: string | null;
  collection_order: number;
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
  published_at: string | null;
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
  audio_delay_ms: number;
  intro_start_s: number | null;
  intro_end_s: number | null;
  intro_source: "auto" | "manual" | null;
  intro_checked_at: string | null;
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
  username: string | null;
  avatar: string | null;
  cover: string | null;
  ranking_opt_in: boolean;
  premium_until: string | null;
  is_blocked: boolean;
  suspended_until: string | null;
  block_reason: string | null;
  role: "user" | "admin";
  created_at: string;
  updated_at: string;
};

export type AnnouncementRow = { id: string; title: string; body: string; is_active: boolean; created_at: string };
export type UserDeviceRow = { id: string; user_id: string; device_key: string; name: string; created_at: string; last_seen: string };
export type MyListRow = { user_id: string; title_id: string; added_at: string };

export type WatchedRow = { user_id: string; target_id: string; title_id: string; watched_at: string };
export type SupportTicketRow = {
  id: string;
  user_id: string;
  status: "open" | "closed";
  admin_unread: boolean;
  user_unread: boolean;
  created_at: string;
  last_message_at: string;
};
export type SupportMessageRow = { id: string; ticket_id: string; sender: "user" | "admin"; body: string; created_at: string };

export type WatchHistoryRow = {
  user_id: string;
  title_id: string;
  episode_id: string | null;
  position_seconds: number;
  duration_seconds: number | null;
  completed: boolean;
  updated_at: string;
};

export type PlanRow = {
  id: string;
  name: string;
  days: number;
  price_cents: number;
  sort_order: number;
  is_active: boolean;
};

export type AppSettingRow = { key: string; value: string; is_public: boolean; updated_at: string };

export type PaymentRow = {
  id: string;
  user_id: string;
  plan_id: string;
  plan_days: number;
  amount_cents: number;
  status: "pending" | "approved" | "rejected";
  receipt_path: string;
  user_note: string | null;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

export type AdRow = {
  id: string;
  title: string;
  description: string | null;
  media_type: "image" | "video";
  media_path: string;
  duration_seconds: number;
  link_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type AdViewRow = {
  id: string;
  user_id: string;
  ad_id: string | null;
  title_id: string;
  episode_id: string | null;
  required_seconds: number;
  started_at: string;
  completed_at: string | null;
};

export type WatchGrantRow = {
  id: string;
  user_id: string;
  title_id: string;
  episode_id: string | null;
  ad_view_id: string | null;
  expires_at: string;
  created_at: string;
};

export type AdStartResult =
  | { required: false; has_video?: boolean }
  | {
      required: true;
      view_id: string;
      ad: Pick<
        AdRow,
        "title" | "description" | "media_type" | "media_path" | "duration_seconds" | "link_url"
      >;
    };

export type AdminStats = {
  users_total: number;
  users_premium: number;
  users_free: number;
  payments_pending: number;
  payments_approved: number;
  payments_rejected: number;
  ads_total: number;
  ads_active: number;
  ad_plays: number;
  ad_completions: number;
};

export type AdminUserRow = Pick<
  ProfileRow,
  "id" | "username" | "display_name" | "role" | "premium_until" | "is_blocked" | "created_at" | "suspended_until" | "block_reason"
> & { email: string };

export type VideoProblemRow = {
  title_id: string;
  episode_id: string | null;
  title: string;
  episode_label: string | null;
  reports: number;
  users: number;
  last_at: string;
  kinds: string[];
  notes: string[] | null;
};

export type EarningsData = {
  today_cents: number;
  last7_cents: number;
  month_cents: number;
  total_cents: number;
  approved_count: number;
  pending_count: number;
  pending_cents: number;
  by_month: Array<{ month: string; cents: number; count: number }>;
  by_plan: Array<{ plan: string; days: number; cents: number; count: number }>;
};

export type PixChargeRow = {
  id: string;
  user_id: string;
  plan_id: string;
  plan_days: number;
  amount_cents: number;
  status: "pending" | "paid" | "expired";
  mp_payment_id: string | null;
  qr_code: string | null;
  qr_code_base64: string | null;
  expires_at: string | null;
  created_at: string;
  paid_at: string | null;
  payment_id: string | null;
};

export type AdminLogRow = { id: number; created_at: string; admin_id: string | null; action: string; target: string | null; details: string | null };

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      categories: Table<CategoryRow, "name" | "slug">;
      collections: Table<CollectionRow, "name" | "slug">;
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
      announcements: Table<AnnouncementRow, "title">;
      admin_log: Table<AdminLogRow, "action">;
      pix_charges: Table<PixChargeRow, "user_id" | "plan_id" | "plan_days" | "amount_cents">;
      user_devices: Table<UserDeviceRow, "user_id" | "device_key">;
      profiles: Table<ProfileRow, "id">;
      plans: Table<PlanRow, "id" | "name" | "days" | "price_cents">;
      app_settings: Table<AppSettingRow, "key">;
      payments: Table<
        PaymentRow,
        "user_id" | "plan_id" | "plan_days" | "amount_cents" | "receipt_path",
        [
          FK<"payments_plan_id_fkey", "plan_id", "plans">,
        ]
      >;
      ads: Table<AdRow, "title" | "media_type" | "media_path" | "duration_seconds">;
      ad_views: Table<AdViewRow, "user_id" | "title_id" | "required_seconds">;
      watch_grants: Table<WatchGrantRow, "user_id" | "title_id" | "expires_at">;
      my_list: Table<
        MyListRow,
        "user_id" | "title_id",
        [FK<"my_list_title_id_fkey", "title_id", "titles">]
      >;
      watched: Table<WatchedRow, "user_id" | "target_id" | "title_id">;
      support_tickets: Table<SupportTicketRow, "user_id">;
      support_messages: Table<SupportMessageRow, "ticket_id" | "sender" | "body">;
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
    Functions: {
      request_payment: {
        Args: { p_plan_id: string; p_receipt_path: string; p_note?: string | null };
        Returns: string;
      };
      review_payment: {
        Args: { p_payment_id: string; p_approve: boolean; p_reason?: string | null };
        Returns: string | null;
      };
      start_ad: {
        Args: { p_title_id: string; p_episode_id?: string | null };
        Returns: AdStartResult;
      };
      complete_ad: {
        Args: { p_view_id: string };
        Returns: { ok: boolean; remaining_seconds?: number };
      };
      admin_stats: { Args: Record<string, never>; Returns: AdminStats };
      admin_list_users: {
        Args: { p_search?: string | null; p_limit?: number; p_offset?: number };
        Returns: AdminUserRow[];
      };
      admin_reset_user_password: { Args: { p_user_id: string; p_new_password: string }; Returns: undefined };
      register_device: { Args: { p_device_key: string; p_name?: string }; Returns: { ok: boolean; reason?: string; limit?: number } };
      set_watched: { Args: { p_title_id: string; p_episode_id: string | null; p_value: boolean }; Returns: undefined };
      support_send: { Args: { p_body: string }; Returns: string };
      support_user_read: { Args: Record<string, never>; Returns: undefined };
      support_reply: { Args: { p_ticket: string; p_body: string }; Returns: undefined };
      support_admin_set: { Args: { p_ticket: string; p_status: string }; Returns: undefined };
      support_unread_summary: { Args: Record<string, never>; Returns: { admin: number; user: number } };
      admin_draw_candidates: { Args: { p_month: string }; Returns: unknown };
      admin_draw_monthly: { Args: { p_month: string; p_prize_days: number }; Returns: unknown };
      last_monthly_winner: { Args: Record<string, never>; Returns: unknown };
      admin_user_activity: { Args: { p_user: string }; Returns: unknown };
      my_activity_stats: { Args: Record<string, never>; Returns: { seconds: number; streak: number; days: number }[] };
      my_profile_stats: { Args: Record<string, never>; Returns: { xp: number; watched: number; movies: number; episodes: number; animes: number }[] };
      ranking_settle: { Args: Record<string, never>; Returns: undefined };
      ranking_week: { Args: { p_offset?: number }; Returns: { rank: number; name: string; avatar: string | null; points: number; is_me: boolean }[] };
      my_ranking: {
        Args: Record<string, never>;
        Returns: {
          opt_in: boolean;
          week_points: number;
          total_points: number;
          rank: number | null;
          week_end: string;
          last_winner: { name: string; points: number; week: string; is_me: boolean } | null;
        };
      };
      remove_device: { Args: { p_device_id: string }; Returns: undefined };
      is_device_registered: { Args: { p_device_key: string }; Returns: boolean };
      touch_watch: { Args: { p_title_id: string; p_episode_id?: string | null }; Returns: undefined };
      end_watch: { Args: { p_title_id: string; p_episode_id?: string | null }; Returns: undefined };
      admin_set_blocked: { Args: { p_user_id: string; p_blocked: boolean }; Returns: undefined };
      top_titles_week: { Args: { p_limit?: number }; Returns: Array<{ title_id: string; viewers: number }> };
      admin_suspend_user: { Args: { p_user_id: string; p_days: number; p_reason?: string | null }; Returns: string };
      my_suspension: { Args: Record<string, never>; Returns: { suspended: boolean; until?: string | null; reason?: string | null } };
      admin_log_add: { Args: { p_action: string; p_target?: string | null; p_details?: string | null }; Returns: undefined };
      set_reaction: { Args: { p_title_id: string; p_value: number }; Returns: undefined };
      title_reaction_stats: { Args: { p_title_id: string }; Returns: { likes: number; dislikes: number; mine: number | null } };
      admin_reaction_stats: { Args: Record<string, never>; Returns: Array<{ title_id: string; likes: number; dislikes: number }> };
      report_video_problem: {
        Args: { p_title_id: string; p_episode_id?: string | null; p_kind: string; p_note?: string | null };
        Returns: { ok: boolean; duplicate: boolean };
      };
      admin_video_problems: { Args: Record<string, never>; Returns: VideoProblemRow[] };
      admin_resolve_video_reports: { Args: { p_title_id: string; p_episode_id?: string | null }; Returns: number };
      admin_problem_summary: { Args: Record<string, never>; Returns: { videos: number; critical: number } };
      admin_earnings: { Args: Record<string, never>; Returns: EarningsData };
      start_pix_charge: { Args: { p_plan_id: string }; Returns: { id: string; amount_cents: number; plan_days: number } };
      attach_pix_charge: {
        Args: { p_charge_id: string; p_mp_payment_id: string; p_qr_code: string; p_qr_base64: string; p_expires_at: string };
        Returns: undefined;
      };
      confirm_pix_charge: {
        Args: { p_charge_id: string; p_mp_payment_id: string; p_amount_cents: number; p_secret: string };
        Returns: { ok: boolean; already?: boolean; reason?: string; premium_until?: string };
      };
      admin_adjust_premium: { Args: { p_user_id: string; p_days: number }; Returns: string | null };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
