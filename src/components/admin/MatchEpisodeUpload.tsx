"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, Loader2, X } from "lucide-react";
import { VideoPickButton } from "@/components/admin/VideoPickButton";
import { useUploadQueue } from "@/components/admin/UploadQueue";
import type { PickedVideo } from "@/lib/nativeUpload";

export type MatchEpisode = { id: string; season: number; number: number; name: string; hasVideo: boolean };

/** Descobre temporada/episódio pelo nome do arquivo: "S01E05", "T1E5", "1x05", "Temporada 1 Episódio 5", "Ep 05", "- 05". */
export function parseEpisodeName(file: string): { season: number | null; episode: number | null } {
  const base = file.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ");
  let m = base.match(/(?<![a-z])[st](\d{1,2})\s*[-. ]?\s*e(\d{1,3})/i);
  if (m) return { season: Number(m[1]), episode: Number(m[2]) };
  m = base.match(/\b(\d{1,2})x(\d{1,3})\b/i);
  if (m) return { season: Number(m[1]), episode: Number(m[2]) };
  m = base.match(/temporada\s*(\d{1,2}).*?(?:ep|epis[oó]dio)\s*\.?\s*(\d{1,3})/i);
  if (m) return { season: Number(m[1]), episode: Number(m[2]) };
  m = base.match(/(?:\bep(?:is[oó]dio)?|\be)\s*\.?\s*(\d{1,3})\b/i);
  if (m) return { season: null, episode: Number(m[1]) };
  const nums = [...base.matchAll(/(?<![\d.])(\d{1,3})(?![\d.]|\s*p\b|\s*k\b)/gi)].map((x) => Number(x[1])).filter((n) => n >= 1 && ![240, 360, 480, 720].includes(n));
  if (nums.length) return { season: null, episode: nums[nums.length - 1] };
  return { season: null, episode: null };
}

type Row = { file: PickedVideo; epId: string };

/**
 * Envio em lote para episódios que JÁ existem (por exemplo, os importados do TMDB):
 * escolhe vários arquivos (uma temporada inteira ou várias), o app descobre o episódio pelo nome,
 * você confere e os vídeos sobem em segundo plano, cada um ligado ao episódio certo.
 */
export function MatchEpisodeUpload({ titleId, episodes }: { titleId: string; episodes: MatchEpisode[] }) {
  const queue = useUploadQueue();
  const seasons = useMemo(() => Array.from(new Set(episodes.map((e) => e.season))).sort((a, b) => a - b), [episodes]);
  const [defSeason, setDefSeason] = useState<number>(seasons[0] ?? 1);
  const [rows, setRows] = useState<Row[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const byId = useMemo(() => new Map(episodes.map((e) => [e.id, e])), [episodes]);

  function match(f: PickedVideo, season: number): string {
    const p = parseEpisodeName(f.name);
    const s = p.season ?? season;
    return episodes.find((e) => e.season === s && e.number === p.episode)?.id ?? "";
  }

  function pick(files: PickedVideo[]) {
    if (files.length === 0) {
      setMsg({ ok: false, text: "Escolha arquivos de vídeo." });
      return;
    }
    setMsg(null);
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true })).slice(0, 100);
    setRows(sorted.map((file) => ({ file, epId: match(file, defSeason) })));
  }

  const dup = useMemo(() => {
    const seen = new Map<string, number>();
    rows.forEach((r) => r.epId && seen.set(r.epId, (seen.get(r.epId) ?? 0) + 1));
    return new Set([...seen].filter(([, n]) => n > 1).map(([id]) => id));
  }, [rows]);
  const missing = rows.filter((r) => !r.epId).length;
  const replacing = rows.filter((r) => r.epId && byId.get(r.epId)?.hasVideo).length;
  const ready = rows.length > 0 && missing === 0 && dup.size === 0;

  function start() {
    const ids = rows.map((r) => {
      const ep = byId.get(r.epId)!;
      return queue.enqueue(r.file, `T${ep.season} E${ep.number} · ${ep.name}`, { kind: "episode", id: r.epId }, `/admin/titulos/${titleId}/episodios`);
    });
    setMine(ids);
    setMsg({ ok: true, text: `${rows.length} vídeo(s) na fila. Eles sobem em segundo plano, um de cada vez; acompanhe no painel de envios.` });
    setRows([]);
  }

  return (
    <details className="mb-6 rounded-2xl border border-gold-500/30 bg-ink-900">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gold-300">Enviar vários vídeos de uma vez (o app encaixa pelo nome do arquivo)</summary>
      <div className="space-y-3 border-t border-white/10 p-4">
        <p className="text-xs text-zinc-400">
          Escolha todos os arquivos de uma vez. Nomes como <b>S01E05</b>, <b>1x05</b> ou <b>Ep 05</b> são reconhecidos. Antes de enviar você confere o episódio de cada arquivo.
        </p>
        {seasons.length > 1 && (
          <label className="block text-xs text-zinc-400">
            Temporada para arquivos sem a temporada no nome
            <select
              value={defSeason}
              onChange={(e) => {
                const s = Number(e.target.value);
                setDefSeason(s);
                setRows((l) => l.map((r) => (parseEpisodeName(r.file.name).season == null ? { ...r, epId: match(r.file, s) } : r)));
              }}
              className="mt-1 block rounded-xl border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white"
            >
              {seasons.map((s) => (
                <option key={s} value={s}>
                  Temporada {s}
                </option>
              ))}
            </select>
          </label>
        )}
        <VideoPickButton multiple onPicked={pick} className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2.5 text-sm font-semibold text-black">
          Escolher vídeos
        </VideoPickButton>

        {rows.length > 0 && (
          <>
            <ul className="space-y-2">
              {rows.map((r, i) => {
                const bad = !r.epId || dup.has(r.epId);
                return (
                  <li key={i} className={`rounded-xl border p-2 ${bad ? "border-red-500/50" : "border-white/10"} bg-ink-800`}>
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span className="truncate">{r.file.name}</span>
                      <button type="button" aria-label="Tirar da lista" onClick={() => setRows((l) => l.filter((_, k) => k !== i))}>
                        <X size={14} />
                      </button>
                    </div>
                    <select
                      value={r.epId}
                      onChange={(e) => setRows((l) => l.map((x, k) => (k === i ? { ...x, epId: e.target.value } : x)))}
                      aria-label="Episódio deste arquivo"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-ink-900 px-2 py-2 text-sm text-white"
                    >
                      <option value="">— escolher episódio —</option>
                      {seasons.map((s) => (
                        <optgroup key={s} label={`Temporada ${s}`}>
                          {episodes
                            .filter((e) => e.season === s)
                            .map((e) => (
                              <option key={e.id} value={e.id}>
                                E{e.number} · {e.name}
                                {e.hasVideo ? " (já tem vídeo)" : ""}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                    {!r.epId && <p className="mt-1 text-xs text-red-300">Não encontrei o episódio pelo nome. Escolha na lista.</p>}
                    {r.epId && dup.has(r.epId) && <p className="mt-1 text-xs text-red-300">Outro arquivo já está neste episódio.</p>}
                  </li>
                );
              })}
            </ul>
            {replacing > 0 && <p className="text-xs text-amber-300">{replacing} episódio(s) já têm vídeo e serão substituídos.</p>}
            <button
              type="button"
              disabled={!ready}
              onClick={start}
              className="w-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-3 text-sm font-semibold text-black disabled:opacity-50"
            >
              {ready ? `Enviar ${rows.length} vídeo(s)` : missing > 0 ? `Falta escolher o episódio de ${missing} arquivo(s)` : "Há episódios repetidos"}
            </button>
          </>
        )}

        {mine.length > 0 && (
          <ul className="space-y-2" aria-label="Andamento dos envios">
            {queue.jobs
              .filter((j) => mine.includes(j.id))
              .map((j) => (
                <li key={j.id} className="rounded-xl border border-white/10 bg-ink-800 p-2 text-xs">
                  <p className="truncate font-medium text-zinc-100">{j.label}</p>
                  {j.phase === "queued" && (
                    <p className="mt-1 flex items-center gap-1.5 text-zinc-400">
                      <Clock size={12} /> Na fila
                    </p>
                  )}
                  {(j.phase === "preparing" || j.phase === "processing") && (
                    <p className="mt-1 flex items-center gap-1.5 text-zinc-300">
                      <Loader2 size={12} className="animate-spin" /> {j.phase === "preparing" ? "Preparando…" : `A Bunny está preparando (${j.encode}%)`}
                    </p>
                  )}
                  {j.phase === "uploading" && <p className="mt-1 text-zinc-400">Enviando… {j.pct}%</p>}
                  {j.phase === "done" && (
                    <p className="mt-1 flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 size={12} /> Pronto!
                    </p>
                  )}
                  {(j.phase === "error" || j.phase === "interrupted") && (
                    <p role="alert" className="mt-1 text-red-300">
                      {j.error ?? "Envio interrompido. Use o painel de envios."}
                    </p>
                  )}
                </li>
              ))}
          </ul>
        )}
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-400" : "text-red-300"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </details>
  );
}
