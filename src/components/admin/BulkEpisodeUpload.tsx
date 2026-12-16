"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Loader2, X } from "lucide-react";
import { createEpisodesForUpload } from "@/app/admin/actions";
import { useUploadQueue } from "@/components/admin/UploadQueue";
import { inputCls } from "@/components/admin/ui";

type Row = { file: File; number: number; name: string };

function cleanName(file: string) {
  return file.replace(/\.[^.]+$/, "").replace(/[_.]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

/**
 * Adiciona vários episódios de uma temporada de uma vez: escolhe os vídeos, confere número e nome
 * e o app cria os episódios e envia cada vídeo em segundo plano (um de cada vez), ligando sozinho ao episódio.
 */
export function BulkEpisodeUpload({
  titleId,
  seasonId,
  seasonNumber,
  nextEpisode,
}: {
  titleId: string;
  seasonId: string;
  seasonNumber: number;
  nextEpisode: number;
}) {
  const queue = useUploadQueue();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function pick(list: FileList | null) {
    if (!list) return;
    const files = Array.from(list).filter((f) => f.type.startsWith("video/"));
    if (files.length === 0) {
      setMsg({ ok: false, text: "Escolha arquivos de vídeo." });
      return;
    }
    files.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
    setMsg(null);
    setRows(
      files.slice(0, 50).map((file, i) => {
        const n = nextEpisode + i;
        const base = cleanName(file.name);
        return { file, number: n, name: base || `Episódio ${n}` };
      }),
    );
  }

  async function start() {
    setBusy(true);
    setMsg(null);
    const res = await createEpisodesForUpload(
      titleId,
      seasonId,
      rows.map((r) => ({ number: r.number, name: r.name })),
    );
    if (!res.ok) {
      setBusy(false);
      setMsg({ ok: false, text: res.error });
      return;
    }
    const ids = rows.map((r, i) =>
      queue.enqueue(r.file, `T${seasonNumber} E${r.number} · ${r.name}`, { kind: "episode", id: res.ids[i] }, `/admin/titulos/${titleId}/episodios`),
    );
    setMine(ids);
    setMsg({ ok: true, text: `${rows.length} episódio(s) criado(s). Os vídeos estão sendo enviados em segundo plano: acompanhe no painel de envios.` });
    setRows([]);
    setBusy(false);
    router.refresh();
  }

  return (
    <details className="mt-3 rounded-xl border border-dashed border-gold-500/30">
      <summary className="cursor-pointer px-3 py-2.5 text-sm text-gold-300">+ Adicionar vários episódios (envio em segundo plano)</summary>
      <div className="space-y-3 border-t border-white/10 p-3">
        <p className="text-xs text-zinc-400">
          Escolha os vídeos de uma vez. Os episódios são criados e os vídeos enviados em segundo plano, um de cada vez. Você pode navegar pelo app enquanto envia.
        </p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2.5 text-sm font-semibold text-black"
        >
          Escolher vídeos
        </button>
        <input ref={input} type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
        {rows.length > 0 && (
          <>
            <ul className="space-y-2">
              {rows.map((r, i) => (
                <li key={i} className="rounded-xl border border-white/10 bg-ink-800 p-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="truncate">{r.file.name}</span>
                    <button type="button" aria-label="Tirar da lista" onClick={() => setRows((l) => l.filter((_, k) => k !== i))}>
                      <X size={14} />
                    </button>
                  </div>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="number"
                      min={1}
                      aria-label="Número do episódio"
                      value={r.number}
                      onChange={(e) => setRows((l) => l.map((x, k) => (k === i ? { ...x, number: Number(e.target.value) } : x)))}
                      className={`${inputCls} w-20`}
                    />
                    <input
                      aria-label="Nome do episódio"
                      value={r.name}
                      maxLength={200}
                      onChange={(e) => setRows((l) => l.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
                      className={`${inputCls} min-w-0 flex-1`}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busy}
              onClick={start}
              className="w-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-3 text-sm font-semibold text-black disabled:opacity-60"
            >
              {busy ? "Criando…" : `Criar ${rows.length} episódio(s) e enviar`}
            </button>
          </>
        )}
        {mine.length > 0 && (
          <ul className="space-y-2" aria-label="Andamento dos envios desta temporada">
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
                  {j.phase === "preparing" && (
                    <p className="mt-1 flex items-center gap-1.5 text-zinc-400">
                      <Loader2 size={12} className="animate-spin" /> Preparando…
                    </p>
                  )}
                  {j.phase === "uploading" && (
                    <>
                      <p className="mt-1 text-zinc-400">Enviando… {j.pct}%</p>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all" style={{ width: `${j.pct}%` }} />
                      </div>
                    </>
                  )}
                  {j.phase === "processing" && (
                    <p className="mt-1 flex items-center gap-1.5 text-zinc-300">
                      <Loader2 size={12} className="animate-spin" /> Enviado. A Bunny está preparando ({j.encode}%).
                    </p>
                  )}
                  {j.phase === "done" && (
                    <p className="mt-1 flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 size={12} /> Pronto! Falta só publicar.
                    </p>
                  )}
                  {(j.phase === "error" || j.phase === "interrupted") && (
                    <p role="alert" className="mt-1 text-red-300">
                      {j.error ?? "Envio interrompido. Use o painel de envios para continuar."}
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
