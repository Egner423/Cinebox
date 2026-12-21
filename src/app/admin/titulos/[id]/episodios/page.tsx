import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { BulkEpisodeUpload } from "@/components/admin/BulkEpisodeUpload";
import { MatchEpisodeUpload, type MatchEpisode } from "@/components/admin/MatchEpisodeUpload";
import { IntroTable } from "@/components/admin/IntroTable";
import { SyncTmdbButton } from "@/components/admin/SyncTmdbButton";
import { EpisodeVideoFields } from "@/components/admin/EpisodeVideoFields";
import { bunnyEnabled } from "@/lib/bunny";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Card, Field, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { deleteEpisode, deleteSeason, saveEpisode, saveSeason, saveSeasonNames } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Episódios" };

export const maxDuration = 60;

export default async function EpisodesPage({ params, searchParams }: PageProps<"/admin/titulos/[id]/episodios">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createServerSupabase();
  const { data: t } = await sb.from("titles").select("id, title, kind").eq("id", id).maybeSingle();
  if (!t || t.kind !== "series") notFound();

  const { data: seasons } = await sb
    .from("seasons")
    .select("id, season_number, name")
    .eq("title_id", id)
    .order("season_number");
  const seasonIds = (seasons ?? []).map((s) => s.id);
  const { data: eps } = seasonIds.length
    ? await sb
        .from("episodes")
        .select("id, season_id, episode_number, name, synopsis, duration_minutes, intro_start_s, intro_end_s")
        .in("season_id", seasonIds)
        .order("episode_number")
    : { data: [] };
  const epIds = (eps ?? []).map((e) => e.id);
  const { data: vids } = epIds.length
    ? await sb.from("video_sources").select("episode_id, url, format").in("episode_id", epIds)
    : { data: [] };
  const vid = new Map((vids ?? []).map((v) => [v.episode_id, v]));
  const seasonNo = new Map((seasons ?? []).map((s) => [s.id, s.season_number]));
  const matchEps: MatchEpisode[] = (eps ?? [])
    .map((e) => ({ id: e.id, season: seasonNo.get(e.season_id) ?? 0, number: e.episode_number, name: e.name, hasVideo: vid.has(e.id) }))
    .sort((x, y) => x.season - y.season || x.number - y.number);
  const nextSeason = Math.max(0, ...(seasons ?? []).map((s) => s.season_number)) + 1;

  return (
    <>
      <PageHeader
        title={`Episódios — ${t.title}`}
        actions={
          <Link href={`/admin/titulos/${id}`} className={btnGhost}>
            ← Voltar ao título
          </Link>
        }
      />
      <Flash ok={first(sp.ok)} error={first(sp.erro)} />
      {process.env.TMDB_ACCESS_TOKEN && <SyncTmdbButton titleId={id} />}
      {bunnyEnabled() && matchEps.length > 0 && <MatchEpisodeUpload titleId={id} episodes={matchEps} />}

      <Card className="mb-6">
        <form action={saveSeason} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="title_id" value={id} />
          <Field label="Nova temporada nº" className="w-32">
            <input name="season_number" type="number" min={1} max={99} defaultValue={nextSeason} className={inputCls} required />
          </Field>
          <Field label="Nome (opcional)" className="min-w-40 flex-1">
            <input name="name" maxLength={80} className={inputCls} />
          </Field>
          <button className={btnGold}>Criar temporada</button>
        </form>
      </Card>

      {(seasons ?? []).length === 0 && <p className="text-sm text-zinc-500">Nenhuma temporada ainda. Crie a primeira acima.</p>}

      {(seasons ?? []).map((s) => {
        const list = (eps ?? []).filter((e) => e.season_id === s.id);
        const nextEp = Math.max(0, ...list.map((e) => e.episode_number)) + 1;
        return (
          <Card key={s.id} className="mb-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-lg">
                Temporada {s.season_number}
                {s.name ? ` — ${s.name}` : ""}
              </h2>
              <form action={deleteSeason}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="title_id" value={id} />
                <ConfirmButton message="Excluir a temporada e todos os seus episódios?" className={btnDanger}>
                  Excluir temporada
                </ConfirmButton>
              </form>
            </div>

            {list.length > 0 && (
              <details className="mb-4 rounded-xl border border-gold-500/30 bg-ink-800">
                <summary className="cursor-pointer px-3 py-2.5 text-sm text-gold-300">✎ Editar nomes (temporada e todos os episódios de uma vez)</summary>
                <form action={saveSeasonNames} className="space-y-3 border-t border-white/10 p-3">
                  <input type="hidden" name="title_id" value={id} />
                  <input type="hidden" name="season_id" value={s.id} />
                  <Field label="Nome da temporada (opcional)">
                    <input name="season_name" defaultValue={s.name ?? ""} maxLength={80} placeholder={`Temporada ${s.season_number}`} className={inputCls} />
                  </Field>
                  {list.map((e) => (
                    <Field key={e.id} label={`Episódio ${e.episode_number}`}>
                      <input name={`ep_${e.id}`} defaultValue={e.name} maxLength={200} className={inputCls} />
                    </Field>
                  ))}
                  <button className={btnGold}>Salvar todos os nomes</button>
                </form>
              </details>
            )}

            {list.length > 0 && (
              <details className="mb-4 rounded-xl border border-gold-500/30 bg-ink-800">
                <summary className="cursor-pointer px-3 py-2.5 text-sm text-gold-300">⏭ Marcar aberturas (botão Pular abertura)</summary>
                <IntroTable
                  key={list.map((e) => `${e.id}${e.intro_start_s}${e.intro_end_s}`).join()}
                  titleId={id}
                  episodes={list.map((e) => ({ id: e.id, number: e.episode_number, name: e.name, start: e.intro_start_s, end: e.intro_end_s }))}
                />
              </details>
            )}

            <ul className="space-y-3">
              {list.map((e) => (
                <li key={e.id}>
                  <details className="rounded-xl border border-white/10 bg-ink-800 open:border-gold-500/30">
                    <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-sm">
                      <span>
                        <b className="text-gold-300">{e.episode_number}.</b> {e.name}
                      </span>
                      <span className={`text-xs ${vid.has(e.id) ? "text-emerald-400" : "text-zinc-500"}`}>
                        {vid.has(e.id) ? "com vídeo" : "sem vídeo"}
                      </span>
                    </summary>
                    <div className="space-y-3 border-t border-white/10 p-3">
                      <EpisodeFields action={saveEpisode} titleId={id} seasonId={s.id} ep={e} video={vid.get(e.id)} label="Salvar episódio" />
                      <form action={deleteEpisode}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="title_id" value={id} />
                        <ConfirmButton message="Excluir este episódio?" className={btnDanger}>
                          Excluir episódio
                        </ConfirmButton>
                      </form>
                    </div>
                  </details>
                </li>
              ))}
            </ul>

            {bunnyEnabled() && <BulkEpisodeUpload titleId={id} seasonId={s.id} seasonNumber={s.season_number} nextEpisode={nextEp} />}
            <details className="mt-3 rounded-xl border border-dashed border-gold-500/30">
              <summary className="cursor-pointer px-3 py-2.5 text-sm text-gold-300">+ Adicionar episódio</summary>
              <div className="border-t border-white/10 p-3">
                <EpisodeFields action={saveEpisode} titleId={id} seasonId={s.id} ep={{ episode_number: nextEp }} label="Criar episódio" />
              </div>
            </details>
          </Card>
        );
      })}
    </>
  );
}

function EpisodeFields({
  action,
  titleId,
  seasonId,
  ep,
  video,
  label,
}: {
  action: (fd: FormData) => Promise<void>;
  titleId: string;
  seasonId: string;
  ep: { id?: string; episode_number: number; name?: string; synopsis?: string | null; duration_minutes?: number | null };
  video?: { url: string; format: "mp4" | "hls" };
  label: string;
}) {
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="title_id" value={titleId} />
      <input type="hidden" name="season_id" value={seasonId} />
      {ep.id && <input type="hidden" name="id" value={ep.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nº do episódio">
          <input name="episode_number" type="number" min={1} defaultValue={ep.episode_number} required className={inputCls} />
        </Field>
        <Field label="Duração (min)">
          <input name="duration_minutes" type="number" min={0} defaultValue={ep.duration_minutes ?? ""} className={inputCls} />
        </Field>
      </div>
      <Field label="Nome *">
        <input name="name" defaultValue={ep.name ?? ""} required maxLength={200} className={inputCls} />
      </Field>
      <Field label="Sinopse">
        <textarea name="synopsis" rows={3} defaultValue={ep.synopsis ?? ""} maxLength={3000} className={inputCls} />
      </Field>
      <EpisodeVideoFields
        enabled={bunnyEnabled()}
        episodeName={ep.name ?? `Episódio ${ep.episode_number}`}
        initialUrl={video?.url ?? ""}
        initialFormat={video?.format ?? "mp4"}
        episodeId={ep.id}
        titleId={titleId}
      />
      <button className={btnGold}>{label}</button>
    </form>
  );
}
