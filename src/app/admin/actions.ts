"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { fetchIntro, tvdbIdFromTmdb } from "@/lib/introdb";
import { requireAdmin } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";
import { findBestId, getDetails, getSeriesSeasons, parseLine, type TmdbKind } from "@/lib/tmdb";

/**
 * Toda ação passa por requireAdmin() e usa a sessão do próprio admin.
 * Mesmo que alguém chamasse uma ação sem ser admin, a RLS do banco recusaria a gravação.
 */

export type ActionResult = { ok: true; id?: string; message?: string } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refreshCatalog() {
  revalidateTag("catalog", "max");
}

type Sb = Awaited<ReturnType<typeof createServerSupabase>>;

/** Registra no histórico do admin. Uma falha aqui nunca desfaz a ação já feita. */
async function logAdmin(supabase: Sb, action: string, target?: string | null, details?: string | null) {
  try {
    await supabase.rpc("admin_log_add", { p_action: action, p_target: target ?? null, p_details: details ?? null });
  } catch {
    // ignorado de propósito
  }
}

function str(v: FormDataEntryValue | null) {
  return typeof v === "string" ? v.trim() : "";
}

function intOrNull(v: unknown) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : NaN;
}

function validVideoUrl(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/* ───────────── Títulos ───────────── */

export type TitleInput = {
  id: string;
  kind: "movie" | "series";
  title: string;
  slug: string;
  synopsis: string;
  release_year: string;
  duration_minutes: string;
  age_rating: string;
  tmdb_id: number | null;
  poster_path: string | null;
  banner_path: string | null;
  tmdb_poster_path: string | null;
  tmdb_backdrop_path: string | null;
  is_published: boolean;
  is_featured: boolean;
  is_anime: boolean;
  category_ids: string[];
  video_url: string;
  video_format: "mp4" | "hls";
};

export async function saveTitle(input: TitleInput): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabase();

  if (!UUID.test(input.id)) return fail("Identificador inválido.");
  const title = input.title.trim();
  if (title.length < 1 || title.length > 200) return fail("Informe o título (até 200 caracteres).");
  const slug = slugify(input.slug || title);
  if (!slug) return fail("Endereço (slug) inválido.");
  if (input.kind !== "movie" && input.kind !== "series") return fail("Tipo inválido.");
  if (input.synopsis.length > 5000) return fail("Sinopse muito longa (máx. 5000 caracteres).");

  const year = intOrNull(input.release_year);
  const duration = intOrNull(input.duration_minutes);
  if (Number.isNaN(year) || (year !== null && (year < 1888 || year > 2100))) return fail("Ano inválido.");
  if (Number.isNaN(duration)) return fail("Duração inválida.");

  const videoUrl = input.video_url.trim();
  if (videoUrl && !validVideoUrl(videoUrl)) return fail("O link do vídeo precisa começar com https://");
  if (videoUrl && input.kind === "series") return fail("Em séries, o vídeo é cadastrado em cada episódio.");

  const { data: existing } = await supabase
    .from("titles")
    .select("poster_path, banner_path")
    .eq("id", input.id)
    .maybeSingle();

  const row = {
    id: input.id,
    kind: input.kind,
    title,
    slug,
    synopsis: input.synopsis.trim() || null,
    release_year: year,
    duration_minutes: duration,
    age_rating: input.age_rating.trim() || null,
    tmdb_id: input.tmdb_id,
    poster_path: input.poster_path,
    banner_path: input.banner_path,
    tmdb_poster_path: input.tmdb_poster_path,
    tmdb_backdrop_path: input.tmdb_backdrop_path,
    is_published: input.is_published,
    is_featured: input.is_featured,
    is_anime: Boolean(input.is_anime),
  };

  const { error } = await supabase.from("titles").upsert(row, { onConflict: "id" });
  if (error) {
    if (error.code === "23505") return fail("Já existe um título com esse endereço (slug). Troque o slug.");
    return fail("Não foi possível salvar o título.");
  }

  // Categorias: troca o conjunto inteiro.
  const { error: delCat } = await supabase.from("title_categories").delete().eq("title_id", input.id);
  if (delCat) return fail("Título salvo, mas falhou ao atualizar as categorias.");
  if (input.category_ids.length > 0) {
    const { error: insCat } = await supabase
      .from("title_categories")
      .insert(input.category_ids.filter((c) => UUID.test(c)).map((category_id) => ({ title_id: input.id, category_id })));
    if (insCat) return fail("Título salvo, mas falhou ao atualizar as categorias.");
  }

  // Vídeo do filme.
  if (input.kind === "movie") {
    const { error: delVid } = await supabase.from("video_sources").delete().eq("title_id", input.id);
    if (delVid) return fail("Título salvo, mas falhou ao atualizar o vídeo.");
    if (videoUrl) {
      const { error: insVid } = await supabase
        .from("video_sources")
        .insert({ title_id: input.id, url: videoUrl, format: input.video_format });
      if (insVid) return fail("Título salvo, mas o link do vídeo foi recusado.");
    }
  }

  // Apaga do Storage as imagens que foram substituídas ou removidas.
  if (existing) {
    if (existing.poster_path && existing.poster_path !== input.poster_path) {
      await supabase.storage.from("posters").remove([existing.poster_path]);
    }
    if (existing.banner_path && existing.banner_path !== input.banner_path) {
      await supabase.storage.from("banners").remove([existing.banner_path]);
    }
  }

  refreshCatalog();
  revalidatePath("/admin/titulos");
  await logAdmin(supabase, "Título salvo", input.title);
  return { ok: true, id: input.id, message: "Título salvo." };
}

export async function deleteTitle(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const { data: t } = await supabase.from("titles").select("title, poster_path, banner_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("titles").delete().eq("id", id);
  if (error) redirect("/admin/titulos?erro=" + encodeURIComponent("Não foi possível excluir o título."));
  if (t?.poster_path) await supabase.storage.from("posters").remove([t.poster_path]);
  if (t?.banner_path) await supabase.storage.from("banners").remove([t.banner_path]);
  await logAdmin(supabase, "Título excluído", t?.title ?? id);
  refreshCatalog();
  redirect("/admin/titulos?ok=" + encodeURIComponent("Título excluído."));
}

export async function setPublished(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const publish = str(formData.get("value")) === "true";
  const { data: pt } = await supabase.from("titles").select("title").eq("id", id).maybeSingle();
  await supabase.from("titles").update({ is_published: publish }).eq("id", id);
  await logAdmin(supabase, publish ? "Título publicado" : "Título ocultado", pt?.title ?? id);
  refreshCatalog();
  revalidatePath("/admin/titulos");
}

/* ───────────── Categorias ───────────── */

export async function saveCategory(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const id = str(formData.get("id"));
  const name = str(formData.get("name"));
  const order = intOrNull(str(formData.get("sort_order"))) ?? 0;
  if (!name || name.length > 60 || Number.isNaN(order)) {
    redirect("/admin/categorias?erro=" + encodeURIComponent("Informe um nome válido (até 60 caracteres)."));
  }
  const row = { name, slug: slugify(name), sort_order: order };
  const { error } = id && UUID.test(id)
    ? await supabase.from("categories").update(row).eq("id", id)
    : await supabase.from("categories").insert(row);
  if (error) {
    const msg = error.code === "23505" ? "Já existe uma categoria com esse nome." : "Não foi possível salvar a categoria.";
    redirect("/admin/categorias?erro=" + encodeURIComponent(msg));
  }
  refreshCatalog();
  redirect("/admin/categorias?ok=" + encodeURIComponent("Categoria salva."));
}

/** Garante que cada gênero do TMDB exista como categoria (cria as que faltam) e devolve os ids. */
async function ensureCategoryIds(supabase: Awaited<ReturnType<typeof createServerSupabase>>, names: string[]): Promise<string[]> {
  const wanted = Array.from(new Set(names.map((n) => n.trim().slice(0, 60)).filter(Boolean)));
  if (wanted.length === 0) return [];
  const { data: existing } = await supabase.from("categories").select("id, name");
  const ids: string[] = [];
  let created = 0;
  for (const name of wanted) {
    const hit = (existing ?? []).find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (hit) {
      ids.push(hit.id);
      continue;
    }
    const { data: row, error } = await supabase.from("categories").insert({ name, slug: slugify(name) || `cat-${Date.now()}`, sort_order: 0 }).select("id").single();
    if (!error && row) {
      ids.push(row.id);
      created++;
    }
  }
  if (created > 0) refreshCatalog();
  return ids;
}

export async function ensureCategories(names: string[]): Promise<string[]> {
  await requireAdmin();
  if (!Array.isArray(names) || names.length > 20) return [];
  const supabase = await createServerSupabase();
  return ensureCategoryIds(supabase, names.filter((n): n is string => typeof n === "string"));
}

/** Atraso do áudio (ms) de um filme ou episódio, salvo para todos os usuários. */
export async function saveAudioDelay(titleId: string, episodeId: string | null, ms: number): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (!UUID.test(titleId) || (episodeId !== null && !UUID.test(episodeId))) return { ok: false };
  if (!Number.isInteger(ms) || ms < 0 || ms > 3000) return { ok: false };
  const supabase = await createServerSupabase();
  const { error } = episodeId
    ? await supabase.from("episodes").update({ audio_delay_ms: ms }).eq("id", episodeId)
    : await supabase.from("titles").update({ audio_delay_ms: ms }).eq("id", titleId);
  return { ok: !error };
}

/** Marca (ou apaga) a abertura de um episódio; pode valer para a temporada toda. */
export async function saveIntro(
  episodeId: string,
  start: number | null,
  end: number | null,
  wholeSeason: boolean,
): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (!UUID.test(episodeId)) return { ok: false };
  if ((start === null) !== (end === null)) return { ok: false };
  if (start !== null && end !== null && (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > 7200)) {
    return { ok: false };
  }
  const supabase = await createServerSupabase();
  const patch = { intro_start_s: start, intro_end_s: end, intro_source: start === null ? null : ("manual" as const), intro_checked_at: new Date().toISOString() };
  if (wholeSeason) {
    const { data: ep } = await supabase.from("episodes").select("season_id").eq("id", episodeId).maybeSingle();
    if (!ep) return { ok: false };
    const { error } = await supabase.from("episodes").update(patch).eq("season_id", ep.season_id);
    return { ok: !error };
  }
  const { error } = await supabase.from("episodes").update(patch).eq("id", episodeId);
  return { ok: !error };
}

/** Procura as aberturas de uma série no TheIntroDB e marca os episódios (nunca troca marcação feita à mão). */
export async function autoFillIntros(
  titleId: string,
  force = false,
): Promise<{ ok: true; found: number; checked: number; none: number; errors: number; tvdb: boolean; noId?: boolean } | { ok: false; error: string }> {
  await requireAdmin();
  if (!UUID.test(titleId)) return { ok: false, error: "Série inválida." };
  const supabase = await createServerSupabase();
  const { data: t } = await supabase.from("titles").select("tmdb_id, kind").eq("id", titleId).maybeSingle();
  if (!t || t.kind !== "series") return { ok: false, error: "Série não encontrada." };
  if (!t.tmdb_id) return { ok: true, found: 0, checked: 0, none: 0, errors: 0, tvdb: false, noId: true };
  const tvdbId = process.env.TMDB_ACCESS_TOKEN ? await tvdbIdFromTmdb(process.env.TMDB_ACCESS_TOKEN, t.tmdb_id) : null;
  const { data: seasons } = await supabase.from("seasons").select("id, season_number").eq("title_id", titleId);
  const seasonNo = new Map((seasons ?? []).map((x) => [x.id, x.season_number]));
  if (seasonNo.size === 0) return { ok: true, found: 0, checked: 0, none: 0, errors: 0, tvdb: !!tvdbId };
  let q = supabase
    .from("episodes")
    .select("id, season_id, episode_number, intro_start_s, intro_source, intro_checked_at")
    .in("season_id", [...seasonNo.keys()]);
  if (!force) q = q.is("intro_checked_at", null);
  const { data: eps } = await q.order("episode_number").limit(60);
  let found = 0;
  let checked = 0;
  let none = 0;
  let errors = 0;
  const todo = (eps ?? []).filter((e) => e.intro_source !== "manual").slice(0, 40);
  // 5 consultas ao mesmo tempo, para não passar do tempo limite.
  for (let i = 0; i < todo.length; i += 5) {
    const batch = todo.slice(i, i + 5);
    const results = await Promise.all(
      batch.map((e) => fetchIntro({ tvdbId, tmdbId: t.tmdb_id }, seasonNo.get(e.season_id) ?? 1, e.episode_number)),
    );
    for (let k = 0; k < batch.length; k++) {
      const r = results[k];
      checked++;
      if (r.status === "error") {
        errors++; // não marca como consultado: tenta de novo depois
        continue;
      }
      const patch =
        r.status === "ok"
          ? { intro_start_s: r.start, intro_end_s: r.end, intro_source: "auto" as const, intro_checked_at: new Date().toISOString() }
          : { intro_checked_at: new Date().toISOString() };
      if (r.status === "none") none++;
      const { error } = await supabase.from("episodes").update(patch).eq("id", batch[k].id);
      if (!error && r.status === "ok") found++;
    }
  }
  return { ok: true, found, checked, none, errors, tvdb: !!tvdbId };
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const { data: cat } = await supabase.from("categories").select("name").eq("id", id).maybeSingle();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) redirect("/admin/categorias?erro=" + encodeURIComponent("Não foi possível excluir."));
  await logAdmin(supabase, "Categoria excluída", cat?.name ?? id);
  refreshCatalog();
  redirect("/admin/categorias?ok=" + encodeURIComponent("Categoria excluída."));
}

/* ───────────── Temporadas e episódios ───────────── */

export async function saveSeason(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const titleId = str(formData.get("title_id"));
  const back = `/admin/titulos/${titleId}/episodios`;
  const num = Number(str(formData.get("season_number")));
  if (!UUID.test(titleId) || !Number.isInteger(num) || num < 1 || num > 99) {
    redirect(back + "?erro=" + encodeURIComponent("Número da temporada inválido."));
  }
  const { error } = await supabase
    .from("seasons")
    .insert({ title_id: titleId, season_number: num, name: str(formData.get("name")) || null });
  if (error) {
    const msg = error.code === "23505" ? "Essa temporada já existe." : "Não foi possível criar a temporada.";
    redirect(back + "?erro=" + encodeURIComponent(msg));
  }
  refreshCatalog();
  redirect(back + "?ok=" + encodeURIComponent("Temporada criada."));
}

/** Salva de uma vez o nome da temporada e os nomes de todos os episódios dela. */
export async function saveSeasonNames(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const seasonId = str(formData.get("season_id"));
  const titleId = str(formData.get("title_id"));
  if (!UUID.test(seasonId) || !UUID.test(titleId)) return;
  const back = `/admin/titulos/${titleId}/episodios`;
  const seasonName = str(formData.get("season_name")).slice(0, 80);
  const { error: se } = await supabase.from("seasons").update({ name: seasonName || null }).eq("id", seasonId);
  if (se) redirect(back + "?erro=" + encodeURIComponent("Não foi possível salvar o nome da temporada."));
  let failed = 0;
  let changed = 0;
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("ep_") || typeof value !== "string") continue;
    const epId = key.slice(3);
    const name = value.trim().slice(0, 200);
    if (!UUID.test(epId) || !name) continue;
    const { error } = await supabase.from("episodes").update({ name }).eq("id", epId).eq("season_id", seasonId);
    if (error) failed++;
    else changed++;
  }
  refreshCatalog();
  if (failed) redirect(back + "?erro=" + encodeURIComponent(`${failed} nome(s) não puderam ser salvos.`));
  redirect(back + "?ok=" + encodeURIComponent(`Nomes salvos (${changed} episódio(s)).`));
}

export async function deleteSeason(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const id = str(formData.get("id"));
  const titleId = str(formData.get("title_id"));
  if (!UUID.test(id) || !UUID.test(titleId)) return;
  const back = `/admin/titulos/${titleId}/episodios`;
  const { error } = await supabase.from("seasons").delete().eq("id", id);
  if (error) redirect(back + "?erro=" + encodeURIComponent("Não foi possível excluir a temporada."));
  refreshCatalog();
  redirect(back + "?ok=" + encodeURIComponent("Temporada excluída."));
}

export async function saveEpisode(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const titleId = str(formData.get("title_id"));
  const seasonId = str(formData.get("season_id"));
  const episodeId = str(formData.get("id"));
  const back = `/admin/titulos/${titleId}/episodios`;
  const err = (m: string): never => redirect(back + "?erro=" + encodeURIComponent(m));

  if (!UUID.test(titleId) || !UUID.test(seasonId)) err("Dados inválidos.");
  const number = Number(str(formData.get("episode_number")));
  const name = str(formData.get("name"));
  const duration = intOrNull(str(formData.get("duration_minutes")));
  const videoUrl = str(formData.get("video_url"));
  const format = str(formData.get("video_format")) === "hls" ? "hls" : "mp4";
  if (!Number.isInteger(number) || number < 1 || number > 9999) err("Número do episódio inválido.");
  if (!name || name.length > 200) err("Informe o nome do episódio.");
  if (Number.isNaN(duration)) err("Duração inválida.");
  if (videoUrl && !validVideoUrl(videoUrl)) err("O link do vídeo precisa começar com https://");

  const row = {
    season_id: seasonId,
    episode_number: number,
    name,
    synopsis: str(formData.get("synopsis")) || null,
    duration_minutes: duration,
  };

  let epId = episodeId;
  if (UUID.test(episodeId)) {
    const { error } = await supabase.from("episodes").update(row).eq("id", episodeId);
    if (error) err("Não foi possível salvar o episódio.");
  } else {
    const { data, error } = await supabase.from("episodes").insert(row).select("id").single();
    if (error || !data) {
      err(error?.code === "23505" ? "Esse número de episódio já existe na temporada." : "Não foi possível criar o episódio.");
      return;
    }
    epId = data.id;
  }

  await supabase.from("video_sources").delete().eq("episode_id", epId);
  if (videoUrl) {
    const { error } = await supabase.from("video_sources").insert({ episode_id: epId, url: videoUrl, format });
    if (error) err("Episódio salvo, mas o link do vídeo foi recusado.");
  }
  refreshCatalog();
  redirect(back + "?ok=" + encodeURIComponent("Episódio salvo."));
}

/**
 * Cria vários episódios de uma vez (sem vídeo ainda) para o envio em segundo plano ligar o vídeo de cada um.
 * Se algum número já existir na temporada, nada é criado.
 */
export async function createEpisodesForUpload(
  titleId: string,
  seasonId: string,
  items: { number: number; name: string }[],
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  await requireAdmin();
  if (!UUID.test(titleId) || !UUID.test(seasonId)) return { ok: false, error: "Dados inválidos." };
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return { ok: false, error: "Escolha de 1 a 50 vídeos." };
  const seen = new Set<number>();
  const rows: { season_id: string; episode_number: number; name: string }[] = [];
  for (const it of items) {
    const number = Number(it.number);
    const name = typeof it.name === "string" ? it.name.trim() : "";
    if (!Number.isInteger(number) || number < 1 || number > 9999) return { ok: false, error: "Número de episódio inválido." };
    if (!name || name.length > 200) return { ok: false, error: "Todo episódio precisa de um nome." };
    if (seen.has(number)) return { ok: false, error: `O número ${number} está repetido.` };
    seen.add(number);
    rows.push({ season_id: seasonId, episode_number: number, name });
  }
  const supabase = await createServerSupabase();
  const { data: season } = await supabase.from("seasons").select("id").eq("id", seasonId).eq("title_id", titleId).maybeSingle();
  if (!season) return { ok: false, error: "Temporada não encontrada." };
  const { data, error } = await supabase.from("episodes").insert(rows).select("id, episode_number");
  if (error || !data) {
    return { ok: false, error: error?.code === "23505" ? "Algum desses números já existe na temporada." : "Não foi possível criar os episódios." };
  }
  const byNumber = new Map(data.map((d) => [d.episode_number, d.id]));
  refreshCatalog();
  await logAdmin(supabase, "Criou episódios para envio", titleId, `${rows.length} episódio(s)`);
  return { ok: true, ids: rows.map((r) => byNumber.get(r.episode_number) as string) };
}

/**
 * Completa uma série com o que falta do TMDB: cria as temporadas e os episódios que ainda não existem.
 * Nunca altera nem apaga o que já foi criado (nomes, vídeos, etc.).
 */
export async function syncSeriesFromTmdb(
  titleId: string,
): Promise<{ ok: true; seasonsAdded: number; episodesAdded: number; matched?: string } | { ok: false; error: string }> {
  await requireAdmin();
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) return { ok: false, error: "A integração com o TMDB ainda não foi configurada." };
  if (!UUID.test(titleId)) return { ok: false, error: "Série inválida." };
  const supabase = await createServerSupabase();
  const { data: t } = await supabase.from("titles").select("id, title, kind, tmdb_id, release_year").eq("id", titleId).maybeSingle();
  if (!t || t.kind !== "series") return { ok: false, error: "Série não encontrada." };

  try {
    let tmdbId = t.tmdb_id;
    let matched: string | undefined;
    if (!tmdbId) {
      tmdbId = await findBestId(token, "series", t.title, t.release_year);
      if (!tmdbId) return { ok: false, error: "Não encontrei essa série no TMDB. Confira o nome do título." };
      const d = await getDetails(token, "series", tmdbId);
      matched = `${d.title}${d.release_year ? ` (${d.release_year})` : ""}`;
      await supabase.from("titles").update({ tmdb_id: tmdbId }).eq("id", titleId);
    }

    const remote = await getSeriesSeasons(token, tmdbId);
    const { data: have } = await supabase.from("seasons").select("id, season_number").eq("title_id", titleId);
    const seasonByNumber = new Map((have ?? []).map((x) => [x.season_number, x.id]));
    let seasonsAdded = 0;
    let episodesAdded = 0;

    for (const se of remote) {
      let seasonId = seasonByNumber.get(se.season_number);
      if (!seasonId) {
        const { data: row, error } = await supabase
          .from("seasons")
          .insert({ title_id: titleId, season_number: se.season_number, name: se.name })
          .select("id")
          .single();
        if (error || !row) continue;
        seasonId = row.id;
        seasonsAdded++;
      }
      const { data: haveEps } = await supabase.from("episodes").select("episode_number").eq("season_id", seasonId);
      const existing = new Set((haveEps ?? []).map((e) => e.episode_number));
      const missing = se.episodes.filter((e) => !existing.has(e.episode_number));
      if (missing.length === 0) continue;
      const { error } = await supabase.from("episodes").insert(
        missing.map((e) => ({
          season_id: seasonId,
          episode_number: e.episode_number,
          name: e.name,
          synopsis: e.synopsis,
          duration_minutes: e.duration_minutes,
          still_path: e.still,
        })),
      );
      if (!error) episodesAdded += missing.length;
    }

    if (seasonsAdded + episodesAdded > 0) {
      refreshCatalog();
      await logAdmin(supabase, "Série completada com o TMDB", t.title, `${seasonsAdded} temporada(s), ${episodesAdded} episódio(s)`);
    }
    return { ok: true, seasonsAdded, episodesAdded, matched };
  } catch {
    return { ok: false, error: "Não foi possível falar com o TMDB agora. Tente de novo em instantes." };
  }
}

export async function deleteEpisode(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const id = str(formData.get("id"));
  const titleId = str(formData.get("title_id"));
  if (!UUID.test(id) || !UUID.test(titleId)) return;
  const back = `/admin/titulos/${titleId}/episodios`;
  const { error } = await supabase.from("episodes").delete().eq("id", id);
  if (error) redirect(back + "?erro=" + encodeURIComponent("Não foi possível excluir o episódio."));
  refreshCatalog();
  redirect(back + "?ok=" + encodeURIComponent("Episódio excluído."));
}

/* ───────────── Usuários e Premium ───────────── */

export async function setBlocked(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const label = str(formData.get("label")).slice(0, 120) || id;
  const blocked = str(formData.get("blocked")) === "true";
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("admin_set_blocked", { p_user_id: id, p_blocked: blocked });
  if (!error) await logAdmin(supabase, blocked ? "Usuário bloqueado" : "Usuário liberado", label);
  const q = str(formData.get("q"));
  const base = "/admin/usuarios" + (q ? `?q=${encodeURIComponent(q)}&` : "?");
  redirect(
    base +
      (error
        ? "erro=" + encodeURIComponent("Não foi possível atualizar o usuário.")
        : "ok=" + encodeURIComponent(blocked ? "Usuário bloqueado." : "Usuário liberado.")),
  );
}

export async function suspendUser(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const label = str(formData.get("label")).slice(0, 120) || id;
  const days = Number(str(formData.get("days")));
  const reason = str(formData.get("reason")).slice(0, 200);
  const q = str(formData.get("q"));
  const base = "/admin/usuarios" + (q ? `?q=${encodeURIComponent(q)}&` : "?");
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    redirect(base + "erro=" + encodeURIComponent("Informe de 1 a 365 dias."));
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("admin_suspend_user", { p_user_id: id, p_days: days, p_reason: reason || null });
  if (!error) await logAdmin(supabase, "Usuário suspenso", label, `${days} dia(s)${reason ? ` · motivo: ${reason}` : ""}`);
  redirect(
    base +
      (error
        ? "erro=" + encodeURIComponent("Não foi possível suspender o usuário.")
        : "ok=" + encodeURIComponent(`Usuário suspenso por ${days} dia(s).`)),
  );
}

export async function resetUserPassword(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  const q = str(formData.get("q"));
  const base = "/admin/usuarios" + (q ? `?q=${encodeURIComponent(q)}&` : "?");
  if (!UUID.test(id)) return;
  const pass = String(formData.get("password") ?? "");
  if (pass.length < 8) redirect(base + "erro=" + encodeURIComponent("A nova senha precisa ter pelo menos 8 caracteres."));
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("admin_reset_user_password", { p_user_id: id, p_new_password: pass });
  if (!error) await logAdmin(supabase, "Senha de usuário trocada", str(formData.get("label")).slice(0, 120) || id);
  redirect(
    base +
      (error
        ? "erro=" + encodeURIComponent("Não foi possível trocar a senha.")
        : "ok=" + encodeURIComponent("Senha trocada. Avise o usuário para entrar com a nova senha; ele foi desconectado dos aparelhos."))
  );
}

export async function adjustPremium(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  const days = Number(str(formData.get("days")));
  if (!UUID.test(id) || !Number.isInteger(days) || days === 0 || Math.abs(days) > 3650) {
    redirect("/admin/usuarios?erro=" + encodeURIComponent("Informe uma quantidade de dias válida (ex.: 30 ou -7)."));
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("admin_adjust_premium", { p_user_id: id, p_days: days });
  if (!error) await logAdmin(supabase, "Premium ajustado", str(formData.get("label")).slice(0, 120) || id, `${days > 0 ? "+" : ""}${days} dia(s)`);
  const q = str(formData.get("q"));
  const base = "/admin/usuarios" + (q ? `?q=${encodeURIComponent(q)}&` : "?");
  redirect(base + (error ? "erro=" + encodeURIComponent(error.message) : "ok=" + encodeURIComponent("Premium ajustado.")));
}

/* ───────────── Pagamentos ───────────── */

export async function reviewPayment(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const approve = str(formData.get("decision")) === "approve";
  const reason = str(formData.get("reason")) || null;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("review_payment", { p_payment_id: id, p_approve: approve, p_reason: reason });
  if (!error) await logAdmin(supabase, approve ? "Pagamento aprovado" : "Pagamento recusado", `Pagamento ${id.slice(0, 8)}`, reason);
  redirect(
    "/admin/pagamentos?" +
      (error
        ? "erro=" + encodeURIComponent(error.message)
        : "ok=" + encodeURIComponent(approve ? "Pagamento aprovado. Premium ativado." : "Pagamento recusado.")),
  );
}

/* ───────────── Anúncios ───────────── */

export type AdInput = {
  id: string;
  title: string;
  description: string;
  media_type: "image" | "video";
  media_path: string;
  duration_seconds: number;
  link_url: string;
  is_active: boolean;
  sort_order: number;
};

export async function saveAd(input: AdInput): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  if (!UUID.test(input.id)) return fail("Identificador inválido.");
  const title = input.title.trim();
  if (!title || title.length > 120) return fail("Informe o título do anúncio (até 120 caracteres).");
  if (!input.media_path) return fail("Envie a imagem ou o vídeo do anúncio.");
  if (input.media_type !== "image" && input.media_type !== "video") return fail("Tipo de mídia inválido.");
  const duration = Math.round(Number(input.duration_seconds));
  if (!Number.isFinite(duration) || duration < 3 || duration > 120) return fail("A duração deve ficar entre 3 e 120 segundos.");
  const link = input.link_url.trim();
  if (link && !validVideoUrl(link)) return fail("O link de destino precisa começar com https://");
  const order = Math.round(Number(input.sort_order));
  if (!Number.isFinite(order)) return fail("Ordem inválida.");

  const { data: existing } = await supabase.from("ads").select("media_path").eq("id", input.id).maybeSingle();

  const { error } = await supabase.from("ads").upsert(
    {
      id: input.id,
      title,
      description: input.description.trim() || null,
      media_type: input.media_type,
      media_path: input.media_path,
      duration_seconds: duration,
      link_url: link || null,
      is_active: input.is_active,
      sort_order: order,
    },
    { onConflict: "id" },
  );
  if (error) return fail("Não foi possível salvar o anúncio.");

  if (existing && existing.media_path !== input.media_path) {
    await supabase.storage.from("ads").remove([existing.media_path]);
  }
  revalidatePath("/admin/anuncios");
  return { ok: true, id: input.id, message: "Anúncio salvo." };
}

export async function toggleAd(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const adOn = str(formData.get("value")) === "true";
  const { data: adRow } = await supabase.from("ads").select("title").eq("id", id).maybeSingle();
  await supabase.from("ads").update({ is_active: adOn }).eq("id", id);
  await logAdmin(supabase, adOn ? "Anúncio ativado" : "Anúncio desativado", adRow?.title ?? id);
  revalidatePath("/admin/anuncios");
}

export async function deleteAd(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const { data: ad } = await supabase.from("ads").select("title, media_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("ads").delete().eq("id", id);
  if (error) redirect("/admin/anuncios?erro=" + encodeURIComponent("Não foi possível excluir o anúncio."));
  if (ad?.media_path) await supabase.storage.from("ads").remove([ad.media_path]);
  await logAdmin(supabase, "Anúncio excluído", ad?.title ?? id);
  redirect("/admin/anuncios?ok=" + encodeURIComponent("Anúncio excluído."));
}

/* ───────────── Configurações e segurança ───────────── */

export async function saveSettings(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const entries: Array<{ key: string; value: string; is_public: boolean }> = [
    { key: "app_name", value: str(formData.get("app_name")).slice(0, 60) || "CINEBOX", is_public: true },
    { key: "support_contact", value: str(formData.get("support_contact")).slice(0, 200), is_public: true },
    { key: "maintenance_on", value: str(formData.get("maintenance_on")) === "on" ? "true" : "false", is_public: true },
    { key: "maintenance_message", value: str(formData.get("maintenance_message")).slice(0, 300), is_public: true },
    { key: "update_required", value: str(formData.get("update_required")) === "on" ? "true" : "false", is_public: true },
    { key: "pix_key", value: str(formData.get("pix_key")).slice(0, 140), is_public: false },
    { key: "payment_instructions", value: str(formData.get("payment_instructions")).slice(0, 3000), is_public: false },
  ];
  const { error } = await supabase.from("app_settings").upsert(entries, { onConflict: "key" });
  if (error) redirect("/admin/configuracoes?erro=" + encodeURIComponent("Não foi possível salvar."));
  await logAdmin(supabase, "Configurações salvas");
  refreshCatalog();
  revalidatePath("/", "layout");
  redirect("/admin/configuracoes?ok=" + encodeURIComponent("Configurações salvas."));
}

export async function changePassword(formData: FormData) {
  const { user } = await requireAdmin();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const back = (k: "ok" | "erro", m: string): never => redirect(`/admin/seguranca?${k}=${encodeURIComponent(m)}`);

  if (next.length < 10) back("erro", "A nova senha precisa ter pelo menos 10 caracteres.");
  if (next !== confirm) back("erro", "A confirmação não confere com a nova senha.");
  if (next === current) back("erro", "A nova senha precisa ser diferente da atual.");

  const supabase = await createServerSupabase();
  // Confirma a senha atual antes de trocar.
  const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email ?? "", password: current });
  if (authError) back("erro", "A senha atual está incorreta.");
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) back("erro", "Não foi possível trocar a senha. Tente uma senha mais forte.");
  await logAdmin(supabase, "Senha do admin alterada");
  back("ok", "Senha alterada com sucesso.");
}

/* ───────────── Avisos e novidades ───────────── */

export async function saveAnnouncement(formData: FormData) {
  await requireAdmin();
  const title = str(formData.get("title"));
  const body = str(formData.get("body"));
  if (!title || title.length > 120 || body.length > 2000) {
    redirect("/admin/avisos?erro=" + encodeURIComponent("Informe um título (até 120 letras) e um texto de até 2000 letras."));
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("announcements").insert({ title, body, is_active: true });
  if (error) redirect("/admin/avisos?erro=" + encodeURIComponent("Não foi possível publicar o aviso."));
  await logAdmin(supabase, "Aviso publicado", title);
  revalidatePath("/novidades");
  redirect("/admin/avisos?ok=" + encodeURIComponent("Aviso publicado. Os usuários já veem o sino com novidade."));
}

export async function toggleAnnouncement(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  await supabase.from("announcements").update({ is_active: str(formData.get("active")) === "true" }).eq("id", id);
  revalidatePath("/novidades");
  redirect("/admin/avisos?ok=" + encodeURIComponent("Aviso atualizado."));
}

export async function deleteAnnouncement(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  await supabase.from("announcements").delete().eq("id", id);
  await logAdmin(supabase, "Aviso excluído", id.slice(0, 8));
  revalidatePath("/novidades");
  redirect("/admin/avisos?ok=" + encodeURIComponent("Aviso excluído."));
}


/* ───────────── Vídeos com problema ───────────── */

export async function resolveVideoProblem(formData: FormData) {
  await requireAdmin();
  const titleId = str(formData.get("title_id"));
  const episodeRaw = str(formData.get("episode_id"));
  if (!UUID.test(titleId) || (episodeRaw && !UUID.test(episodeRaw))) return;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("admin_resolve_video_reports", {
    p_title_id: titleId,
    p_episode_id: episodeRaw || null,
  });
  if (error) redirect("/admin/problemas?erro=" + encodeURIComponent("Não foi possível marcar como resolvido."));
  await logAdmin(supabase, "Problema de vídeo resolvido", str(formData.get("label")).slice(0, 150) || titleId);
  revalidatePath("/admin", "layout");
  redirect("/admin/problemas?ok=" + encodeURIComponent("Marcado como resolvido."));
}


/* ───────────── Importar vários títulos (TMDB) ───────────── */

export type BulkItem = {
  line: string;
  status: "importado" | "ja_existe" | "nao_encontrado" | "erro";
  title?: string;
  id?: string;
  seasons?: number;
  episodes?: number;
};

const BULK_MAX = 20;
const BULK_MAX_SERIES = 5;

/** Cria rascunhos (não publicados) a partir de uma lista de nomes. O vídeo é adicionado depois, em cada título. */
export async function bulkImportTitles(kind: TmdbKind, text: string, asAnime = false): Promise<{ ok: true; items: BulkItem[] } | { ok: false; error: string }> {
  await requireAdmin();
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) return { ok: false, error: "A integração com o TMDB ainda não foi configurada (falta a chave TMDB_ACCESS_TOKEN)." };
  if (kind !== "movie" && kind !== "series") return { ok: false, error: "Tipo inválido." };

  const seen = new Set<string>();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => {
      const k = l.toLowerCase();
      if (!l || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  if (lines.length === 0) return { ok: false, error: "Escreva pelo menos um nome (um por linha)." };
  const max = kind === "series" ? BULK_MAX_SERIES : BULK_MAX;
  if (lines.length > max) return { ok: false, error: `Envie no máximo ${max} ${kind === "series" ? "séries" : "nomes"} por vez.` };

  const supabase = await createServerSupabase();
  const items: BulkItem[] = [];

  for (const line of lines) {
    try {
      const parsed = parseLine(line);
      if (!parsed) {
        items.push({ line, status: "nao_encontrado" });
        continue;
      }
      const tmdbId = await findBestId(token, kind, parsed.name, parsed.year);
      if (!tmdbId) {
        items.push({ line, status: "nao_encontrado" });
        continue;
      }
      const { data: dup } = await supabase.from("titles").select("id, title").eq("tmdb_id", tmdbId).eq("kind", kind).maybeSingle();
      if (dup) {
        items.push({ line, status: "ja_existe", title: dup.title, id: dup.id });
        continue;
      }
      const d = await getDetails(token, kind, tmdbId);
      if (!d.title) {
        items.push({ line, status: "nao_encontrado" });
        continue;
      }

      // Endereço (slug) único.
      const base = slugify(d.title) || `titulo-${tmdbId}`;
      const candidates = [base, d.release_year ? `${base}-${d.release_year}` : `${base}-${tmdbId}`, `${base}-${tmdbId}`];
      let slug = candidates[candidates.length - 1];
      for (const c of candidates) {
        const { data: taken } = await supabase.from("titles").select("id").eq("slug", c).maybeSingle();
        if (!taken) {
          slug = c;
          break;
        }
      }

      const id = crypto.randomUUID();
      const { error } = await supabase.from("titles").insert({
        id,
        kind,
        title: d.title.slice(0, 200),
        slug,
        synopsis: d.synopsis ? d.synopsis.slice(0, 5000) : null,
        release_year: d.release_year,
        duration_minutes: d.duration_minutes,
        tmdb_id: d.tmdb_id,
        tmdb_poster_path: d.poster,
        tmdb_backdrop_path: d.backdrop,
        is_published: false,
        is_featured: false,
        is_anime: asAnime === true || d.is_anime,
      });
      if (error) {
        items.push({ line, status: "erro", title: d.title });
        continue;
      }
      const genreIds = (await ensureCategoryIds(supabase, d.genres)).map((category_id) => ({ title_id: id, category_id }));
      if (genreIds.length > 0) await supabase.from("title_categories").insert(genreIds);
      let seasonCount = 0;
      let episodeCount = 0;
      if (kind === "series") {
        try {
          const seasons = await getSeriesSeasons(token, tmdbId);
          for (const se of seasons) {
            const { data: sRow, error: sErr } = await supabase
              .from("seasons")
              .insert({ title_id: id, season_number: se.season_number, name: se.name })
              .select("id")
              .single();
            if (sErr || !sRow) continue;
            seasonCount++;
            const { error: eErr } = await supabase.from("episodes").insert(
              se.episodes.map((e) => ({
                season_id: sRow.id,
                episode_number: e.episode_number,
                name: e.name,
                synopsis: e.synopsis,
                duration_minutes: e.duration_minutes,
                still_path: e.still,
              })),
            );
            if (!eErr) episodeCount += se.episodes.length;
          }
        } catch {
          /* a série fica criada; as temporadas podem ser adicionadas depois */
        }
      }
      items.push({ line, status: "importado", title: d.title, id, seasons: seasonCount, episodes: episodeCount });
    } catch {
      items.push({ line, status: "erro" });
    }
  }

  const done = items.filter((i) => i.status === "importado").length;
  if (done > 0) {
    await logAdmin(supabase, "Títulos importados do TMDB", `${done} rascunho(s)`, items.filter((i) => i.status === "importado").map((i) => i.title).join(", ").slice(0, 450));
    refreshCatalog();
  }
  return { ok: true, items };
}

/** Publica de uma vez todos os rascunhos que já têm vídeo. */
export async function publishAllReady() {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("titles")
    .update({ is_published: true })
    .eq("is_published", false)
    .eq("has_video", true)
    .select("id");
  const n = data?.length ?? 0;
  if (n > 0) await logAdmin(supabase, "Publicação em lote", null, `${n} título(s) publicados`);
  refreshCatalog();
  revalidatePath("/admin/titulos");
  redirect("/admin/titulos/prontos?ok=" + encodeURIComponent(n ? `${n} título(s) publicado(s).` : "Nada para publicar."));
}

/* ───────────── Coleções ───────────── */

export async function saveCollection(formData: FormData) {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const id = str(formData.get("id"));
  const name = str(formData.get("name"));
  const order = intOrNull(str(formData.get("sort_order"))) ?? 0;
  if (!name || name.length > 80 || Number.isNaN(order)) {
    redirect("/admin/colecoes?erro=" + encodeURIComponent("Informe um nome válido (até 80 caracteres)."));
  }
  const row = { name, slug: slugify(name), sort_order: order };
  const { error } = id && UUID.test(id)
    ? await supabase.from("collections").update(row).eq("id", id)
    : await supabase.from("collections").insert(row);
  if (error) {
    const msg = error.code === "23505" ? "Já existe uma coleção com esse nome." : "Não foi possível salvar a coleção.";
    redirect("/admin/colecoes?erro=" + encodeURIComponent(msg));
  }
  await logAdmin(supabase, "Coleção salva", name);
  refreshCatalog();
  redirect("/admin/colecoes?ok=" + encodeURIComponent("Coleção salva."));
}

export async function deleteCollection(formData: FormData) {
  await requireAdmin();
  const id = str(formData.get("id"));
  if (!UUID.test(id)) return;
  const supabase = await createServerSupabase();
  const { data: c } = await supabase.from("collections").select("name").eq("id", id).maybeSingle();
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) redirect("/admin/colecoes?erro=" + encodeURIComponent("Não foi possível excluir."));
  await logAdmin(supabase, "Coleção excluída", c?.name ?? id);
  refreshCatalog();
  redirect("/admin/colecoes?ok=" + encodeURIComponent("Coleção excluída."));
}

/** Coloca um título numa coleção (com a posição) ou o tira dela (collection_id vazio). */
export async function setTitleCollection(formData: FormData) {
  await requireAdmin();
  const titleId = str(formData.get("title_id"));
  const colId = str(formData.get("collection_id"));
  const order = intOrNull(str(formData.get("collection_order"))) ?? 0;
  if (!UUID.test(titleId) || (colId && !UUID.test(colId)) || Number.isNaN(order)) {
    redirect("/admin/colecoes?erro=" + encodeURIComponent("Escolha um título e uma coleção."));
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("titles")
    .update({ collection_id: colId || null, collection_order: colId ? order : 0 })
    .eq("id", titleId);
  if (error) redirect("/admin/colecoes?erro=" + encodeURIComponent("Não foi possível salvar."));
  refreshCatalog();
  redirect("/admin/colecoes?ok=" + encodeURIComponent("Coleção atualizada."));
}

/* ───────────── Suporte ───────────── */

export async function replySupport(formData: FormData) {
  await requireAdmin();
  const ticket = str(formData.get("ticket"));
  const body = str(formData.get("body"));
  if (!UUID.test(ticket) || !body || body.length > 1000) redirect(`/admin/suporte/${ticket}?erro=${encodeURIComponent("Escreva uma resposta válida.")}`);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("support_reply", { p_ticket: ticket, p_body: body });
  if (error) redirect(`/admin/suporte/${ticket}?erro=${encodeURIComponent("Não foi possível enviar a resposta.")}`);
  redirect(`/admin/suporte/${ticket}?ok=${encodeURIComponent("Resposta enviada.")}`);
}

export async function setSupportStatus(formData: FormData) {
  await requireAdmin();
  const ticket = str(formData.get("ticket"));
  const status = str(formData.get("status"));
  if (!UUID.test(ticket) || (status !== "open" && status !== "closed")) return;
  const supabase = await createServerSupabase();
  await supabase.rpc("support_admin_set", { p_ticket: ticket, p_status: status });
  redirect(`/admin/suporte/${ticket}?ok=${encodeURIComponent(status === "closed" ? "Conversa encerrada." : "Conversa reaberta.")}`);
}
