"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, ChevronUp, Loader2, RotateCw, UploadCloud, X } from "lucide-react";
import { Upload } from "tus-js-client";
import { attachBunnyVideo, createBunnyUpload, getBunnyStatus } from "@/app/admin/bunny-actions";

type Phase = "preparing" | "uploading" | "processing" | "done" | "error";
type Job = {
  id: string;
  label: string;
  target: { kind: "movie" | "episode"; id: string };
  href: string;
  phase: Phase;
  pct: number;
  encode: number;
  videoId?: string;
  error?: string;
  canRetry?: boolean;
};

type Ctx = {
  enqueue: (file: File, label: string, target: Job["target"], href: string) => void;
  active: number;
};
const QueueCtx = createContext<Ctx | null>(null);

export function useUploadQueue() {
  const c = useContext(QueueCtx);
  if (!c) throw new Error("useUploadQueue fora do UploadQueueProvider");
  return c;
}

/**
 * Fila de envios em segundo plano (painel administrativo).
 * Vive no layout do admin: continua enquanto você navega entre as telas do painel.
 * Ao terminar o envio, o vídeo é ligado sozinho ao filme/episódio.
 */
export function UploadQueueProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [open, setOpen] = useState(true);
  const files = useRef(new Map<string, File>());
  const uploads = useRef(new Map<string, Upload>());

  const patch = useCallback((id: string, p: Partial<Job>) => {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...p } : j)));
  }, []);

  const run = useCallback(
    async (job: Job) => {
      const file = files.current.get(job.id);
      if (!file) return;
      patch(job.id, { phase: "preparing", pct: 0, encode: 0, error: undefined, canRetry: false });
      const res = await createBunnyUpload(job.label || file.name);
      if (!res.ok) {
        patch(job.id, { phase: "error", error: res.error, canRetry: true });
        return;
      }
      const t = res.ticket;
      const up = new Upload(file, {
        endpoint: "https://video.bunnycdn.com/tusupload",
        retryDelays: [0, 3000, 5000, 10000, 20000],
        chunkSize: 8 * 1024 * 1024,
        headers: {
          AuthorizationSignature: t.signature,
          AuthorizationExpire: String(t.expire),
          VideoId: t.videoId,
          LibraryId: t.libraryId,
        },
        metadata: { filetype: file.type, title: job.label || file.name },
        onProgress: (sent, total) => patch(job.id, { pct: Math.round((sent / total) * 100) }),
        onError: () => patch(job.id, { phase: "error", error: "O envio falhou. Verifique a internet e tente de novo.", canRetry: true }),
        onSuccess: async () => {
          uploads.current.delete(job.id);
          files.current.delete(job.id);
          const att = await attachBunnyVideo(job.target.kind, job.target.id, t.playbackUrl);
          if (!att.ok) {
            patch(job.id, { phase: "error", error: `Enviado, mas não foi possível ligar ao título: ${att.error}`, canRetry: false });
            return;
          }
          patch(job.id, { phase: "processing", videoId: t.videoId, pct: 100 });
        },
      });
      uploads.current.set(job.id, up);
      patch(job.id, { phase: "uploading" });
      up.start();
    },
    [patch],
  );

  const enqueue = useCallback<Ctx["enqueue"]>(
    (file, label, target, href) => {
      const job: Job = { id: crypto.randomUUID(), label, target, href, phase: "preparing", pct: 0, encode: 0 };
      files.current.set(job.id, file);
      setJobs((l) => [...l, job]);
      setOpen(true);
      void run(job);
    },
    [run],
  );

  // Acompanha a conversão feita pela Bunny (a cada 5 s, só enquanto houver vídeo sendo preparado).
  const waitingKey = jobs
    .filter((j) => j.phase === "processing" && j.videoId)
    .map((j) => `${j.id}|${j.videoId}`)
    .join(",");
  useEffect(() => {
    if (!waitingKey) return;
    const items = waitingKey.split(",").map((x) => x.split("|") as [string, string]);
    const id = window.setInterval(async () => {
      for (const [jobId, videoId] of items) {
        const s = await getBunnyStatus(videoId);
        if (!s) continue;
        if (s.status === 4) patch(jobId, { phase: "done", encode: 100 });
        else if (s.status === 5 || s.status === 6) patch(jobId, { phase: "error", error: "A Bunny não conseguiu processar este vídeo.", canRetry: false });
        else patch(jobId, { encode: s.progress });
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [waitingKey, patch]);

  const sending = jobs.filter((j) => j.phase === "preparing" || j.phase === "uploading").length;
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  function cancel(j: Job) {
    void uploads.current.get(j.id)?.abort(true);
    uploads.current.delete(j.id);
    files.current.delete(j.id);
    setJobs((l) => l.filter((x) => x.id !== j.id));
  }
  function dismiss(j: Job) {
    setJobs((l) => l.filter((x) => x.id !== j.id));
  }

  const value = useMemo(() => ({ enqueue, active: sending }), [enqueue, sending]);

  return (
    <QueueCtx.Provider value={value}>
      {children}
      {jobs.length > 0 && (
        <aside
          aria-label="Envios de vídeo"
          className="fixed inset-x-3 bottom-4 z-[60] mx-auto max-w-md rounded-2xl border border-gold-500/40 bg-ink-900/97 shadow-2xl backdrop-blur"
        >
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-gold-300"
            aria-expanded={open}
          >
            <span className="flex items-center gap-2">
              <UploadCloud size={16} /> Envios de vídeo ({jobs.length})
              {sending > 0 && <span className="text-xs font-normal text-zinc-400">· {sending} enviando</span>}
            </span>
            {open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          {open && (
            <ul className="max-h-72 space-y-3 overflow-y-auto border-t border-white/10 p-3">
              {jobs.map((j) => (
                <li key={j.id} className="text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={j.href} className="min-w-0 truncate font-medium text-zinc-100 hover:text-gold-300">
                      {j.label || "Vídeo"}
                    </Link>
                    {j.phase === "preparing" || j.phase === "uploading" ? (
                      <button type="button" onClick={() => cancel(j)} aria-label="Cancelar envio" className="text-red-300">
                        <X size={16} />
                      </button>
                    ) : (
                      <button type="button" onClick={() => dismiss(j)} aria-label="Fechar" className="text-zinc-500">
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {j.phase === "preparing" && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                      <Loader2 size={13} className="animate-spin" /> Preparando…
                    </p>
                  )}
                  {j.phase === "uploading" && (
                    <>
                      <p className="mt-1 text-xs text-zinc-400">Enviando… {j.pct}%</p>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all" style={{ width: `${j.pct}%` }} />
                      </div>
                    </>
                  )}
                  {j.phase === "processing" && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-zinc-300">
                      <Loader2 size={13} className="animate-spin" /> Enviado e ligado ao título. A Bunny está preparando ({j.encode}%).
                    </p>
                  )}
                  {j.phase === "done" && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-emerald-400">
                      <CheckCircle2 size={13} /> Pronto! O vídeo já está no título. Falta só publicar.
                    </p>
                  )}
                  {j.phase === "error" && (
                    <div className="mt-1">
                      <p role="alert" className="text-xs text-red-300">
                        {j.error}
                      </p>
                      {j.canRetry && (
                        <button type="button" onClick={() => void run(j)} className="mt-1 flex items-center gap-1 text-xs text-gold-300">
                          <RotateCw size={12} /> Tentar de novo
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </QueueCtx.Provider>
  );
}
