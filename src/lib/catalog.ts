import "server-only";
import { unstable_cache } from "next/cache";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { CategoryRow, EpisodeRow, SeasonRow, TitleRow } from "@/lib/database.types";

/**
 * Consultas públicas do catálogo. Os resultados ficam em cache por 5 minutos
 * e são invalidados na hora quando o admin salva algo (tag "catalog").
 * Assim milhares de visitantes compartilham as mesmas respostas, sem
 * consultar o banco a cada acesso.
 */
export const CATALOG_TAG = "catalog";
const REVALIDATE_SECONDS = 300;
export const PAGE_SIZE = 24;

const CARD_COLUMNS =
  "id, slug, kind, is_anime, title, release_year, has_video, poster_path, tmdb_poster_path, banner_path, tmdb_backdrop_path";

export type TitleCardData = Pick<
  TitleRow,
  | "id"
  | "slug"
  | "kind"
  | "is_anime"
  | "title"
  | "release_year"
  | "has_video"
  | "poster_path"
  | "tmdb_poster_path"
  | "banner_path"
  | "tmdb_backdrop_path"
>;

export type HeroData = TitleCardData &
  Pick<TitleRow, "synopsis" | "age_rating" | "duration_minutes">;

export type CategoryLite = Pick<CategoryRow, "id" | "name" | "slug">;

export type TitleDetail = TitleRow & {
  categories: CategoryLite[];
  seasons: Array<SeasonRow & { episodes: EpisodeRow[] }>;
};

const cacheOpts = { revalidate: REVALIDATE_SECONDS, tags: [CATALOG_TAG] };

export const getFeatured = unstable_cache(
  async (): Promise<HeroData[]> => {
    const sb = createPublicSupabase();
    const cols = `${CARD_COLUMNS}, synopsis, age_rating, duration_minutes`;
    const { data, error } = await sb
      .from("titles")
      .select(cols)
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(5);
    if (error) throw new Error(`Falha ao carregar destaques: ${error.message}`);
    const featured = (data ?? []) as unknown as HeroData[];
    if (featured.length > 0) return featured;

    const { data: latest, error: latestError } = await sb
      .from("titles")
      .select(cols)
      .order("created_at", { ascending: false })
      .limit(1);
    if (latestError) throw new Error(`Falha ao carregar destaques: ${latestError.message}`);
    return (latest ?? []) as unknown as HeroData[];
  },
  ["featured"],
  cacheOpts,
);

export const getLatest = unstable_cache(
  async (kind: "movie" | "series" | "anime" | "all", limit: number): Promise<TitleCardData[]> => {
    const sb = createPublicSupabase();
    let query = sb.from("titles").select(CARD_COLUMNS).order("created_at", { ascending: false });
    if (kind === "anime") query = query.eq("is_anime", true);
    else if (kind !== "all") query = query.eq("kind", kind).eq("is_anime", false);
    const { data, error } = await query.limit(limit);
    if (error) throw new Error(`Falha ao carregar títulos: ${error.message}`);
    return (data ?? []) as unknown as TitleCardData[];
  },
  ["latest"],
  cacheOpts,
);

export const getCategories = unstable_cache(
  async (): Promise<CategoryLite[]> => {
    const sb = createPublicSupabase();
    const { data, error } = await sb
      .from("categories")
      .select("id, name, slug")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw new Error(`Falha ao carregar categorias: ${error.message}`);
    return data ?? [];
  },
  ["categories"],
  cacheOpts,
);

/** Linhas da home: uma por categoria que tenha títulos. */
export const getCategoryRows = unstable_cache(
  async (maxRows: number, perRow: number) => {
    const sb = createPublicSupabase();
    const { data: cats, error: catsError } = await sb
      .from("categories")
      .select("id, name, slug")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (catsError) throw new Error(`Falha ao carregar categorias: ${catsError.message}`);

    const rows = await Promise.all(
      (cats ?? []).map(async (category) => {
        const { data, error } = await sb
          .from("titles")
          .select(`${CARD_COLUMNS}, title_categories!inner(category_id)`)
          .eq("title_categories.category_id", category.id)
          .order("created_at", { ascending: false })
          .limit(perRow);
        if (error) throw new Error(`Falha ao carregar a categoria: ${error.message}`);
        return { category, titles: (data ?? []) as unknown as TitleCardData[] };
      }),
    );
    return rows.filter((r) => r.titles.length > 0).slice(0, maxRows);
  },
  ["category-rows"],
  cacheOpts,
);

export type CatalogQuery = {
  kind?: "movie" | "series";
  /** true = só animes; false = sem animes; ausente = todos. */
  anime?: boolean;
  category?: string;
  q?: string;
  /** Faixa de ano de lançamento (inclusive). */
  yearFrom?: number;
  yearTo?: number;
  sort?: "recent" | "az" | "year";
  page: number;
};

/** Página do catálogo com filtros. Busca 1 item a mais para saber se há próxima página. */
export const getCatalogPage = unstable_cache(
  async (query: CatalogQuery): Promise<{ items: TitleCardData[]; hasMore: boolean }> => {
    const sb = createPublicSupabase();
    const from = (query.page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE; // PAGE_SIZE + 1 itens

    let categoryId: string | null = null;
    if (query.category) {
      const { data: cat, error: catError } = await sb
        .from("categories")
        .select("id")
        .eq("slug", query.category)
        .maybeSingle();
      if (catError) throw new Error(`Falha ao carregar a categoria: ${catError.message}`);
      if (!cat) return { items: [], hasMore: false };
      categoryId = cat.id;
    }

    let builder = sb
      .from("titles")
      .select(categoryId ? `${CARD_COLUMNS}, title_categories!inner(category_id)` : CARD_COLUMNS);
    builder =
      query.sort === "az"
        ? builder.order("title", { ascending: true })
        : query.sort === "year"
          ? builder.order("release_year", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false })
          : builder.order("created_at", { ascending: false });
    if (query.yearFrom !== undefined) builder = builder.gte("release_year", query.yearFrom);
    if (query.yearTo !== undefined) builder = builder.lte("release_year", query.yearTo);

    if (query.kind) builder = builder.eq("kind", query.kind);
    if (query.anime !== undefined) builder = builder.eq("is_anime", query.anime);
    if (categoryId) builder = builder.eq("title_categories.category_id", categoryId);
    if (query.q) {
      const term = query.q.replace(/[%_,()\\]/g, " ").trim().slice(0, 80);
      if (term) builder = builder.ilike("title", `%${term}%`);
    }

    const { data, error } = await builder.range(from, to);
    if (error) throw new Error(`Falha ao carregar o catálogo: ${error.message}`);
    const rows = (data ?? []) as unknown as TitleCardData[];
    return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
  },
  ["catalog-page"],
  cacheOpts,
);

export const getTitleBySlug = unstable_cache(
  async (slug: string): Promise<TitleDetail | null> => {
    const sb = createPublicSupabase();
    const { data, error } = await sb
      .from("titles")
      .select(
        `*, title_categories(categories(id, name, slug)),
         seasons(*, episodes(*))`,
      )
      .eq("slug", slug)
      .order("season_number", { referencedTable: "seasons", ascending: true })
      .order("episode_number", { referencedTable: "seasons.episodes", ascending: true })
      .maybeSingle();

    if (error) throw new Error(`Falha ao carregar o título: ${error.message}`);
    if (!data) return null;
    const raw = data as unknown as TitleRow & {
      title_categories: Array<{ categories: CategoryLite | null }>;
      seasons: Array<SeasonRow & { episodes: EpisodeRow[] }>;
    };
    const { title_categories, seasons, ...title } = raw;
    return {
      ...title,
      categories: title_categories.map((tc) => tc.categories).filter((c): c is CategoryLite => !!c),
      seasons: seasons ?? [],
    };
  },
  ["title-by-slug"],
  cacheOpts,
);

/** Top 10 da semana: os mais assistidos (por pessoas diferentes) nos últimos 7 dias. Vazio se ninguém assistiu. */
export const getTopWeek = unstable_cache(
  async (): Promise<TitleCardData[]> => {
    const sb = createPublicSupabase();
    const { data: ranking, error } = await sb.rpc("top_titles_week", { p_limit: 10 });
    if (error) throw new Error(`Falha ao carregar o Top 10: ${error.message}`);
    const ids = (ranking ?? []).map((r) => r.title_id);
    if (ids.length === 0) return [];
    const { data, error: titlesError } = await sb.from("titles").select(CARD_COLUMNS).in("id", ids);
    if (titlesError) throw new Error(`Falha ao carregar o Top 10: ${titlesError.message}`);
    const byId = new Map((data ?? []).map((t) => [t.id, t as unknown as TitleCardData]));
    return ids.map((id) => byId.get(id)).filter((t): t is TitleCardData => !!t);
  },
  ["top-week"],
  { revalidate: 3600, tags: [CATALOG_TAG] },
);

/** Parecidos: mesmo tipo e o maior número de categorias em comum. */
export const getSimilarTitles = unstable_cache(
  async (titleId: string, kind: "movie" | "series", categoryIds: string[], limit: number): Promise<TitleCardData[]> => {
    if (categoryIds.length === 0) return [];
    const sb = createPublicSupabase();
    const { data, error } = await sb
      .from("titles")
      .select(`${CARD_COLUMNS}, title_categories!inner(category_id)`)
      .in("title_categories.category_id", categoryIds)
      .neq("id", titleId)
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(80);
    if (error) throw new Error(`Falha ao carregar títulos parecidos: ${error.message}`);
    const rows = (data ?? []) as unknown as Array<TitleCardData & { title_categories: Array<{ category_id: string }> }>;
    const seen = new Map<string, { t: TitleCardData; score: number }>();
    for (const { title_categories, ...t } of rows) {
      const score = title_categories.filter((c) => categoryIds.includes(c.category_id)).length;
      const prev = seen.get(t.id);
      seen.set(t.id, { t, score: Math.max(score, prev?.score ?? 0) });
    }
    return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.t);
  },
  ["similar-titles"],
  cacheOpts,
);

/** Coleções (ex.: Vingadores 1–4): uma linha por coleção, filmes na ordem definida pelo admin. */
export const getCollectionRows = unstable_cache(
  async () => {
    const sb = createPublicSupabase();
    const { data: cols, error } = await sb.from("collections").select("id, name, slug").order("sort_order").order("name");
    if (error) throw new Error(`Falha ao carregar coleções: ${error.message}`);
    const rows = await Promise.all(
      (cols ?? []).map(async (collection) => {
        const { data, error: e } = await sb
          .from("titles")
          .select(CARD_COLUMNS)
          .eq("collection_id", collection.id)
          .order("collection_order", { ascending: true })
          .order("release_year", { ascending: true })
          .limit(30);
        if (e) throw new Error(`Falha ao carregar a coleção: ${e.message}`);
        return { collection, titles: (data ?? []) as unknown as TitleCardData[] };
      }),
    );
    return rows.filter((r) => r.titles.length > 0);
  },
  ["collection-rows"],
  cacheOpts,
);

/** Aviso de manutenção (faixa no topo). Fica em cache e é renovado quando o admin salva. */
export const getMaintenance = unstable_cache(
  async (): Promise<string | null> => {
    const sb = createPublicSupabase();
    const { data } = await sb.from("app_settings").select("key, value").in("key", ["maintenance_on", "maintenance_message"]);
    const on = data?.find((r) => r.key === "maintenance_on")?.value === "true";
    const msg = (data?.find((r) => r.key === "maintenance_message")?.value ?? "").trim();
    return on && msg ? msg : null;
  },
  ["maintenance"],
  cacheOpts,
);
