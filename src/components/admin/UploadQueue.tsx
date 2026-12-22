"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Loader2, RotateCw, UploadCloud, X } from "lucide-react";
import type { Upload as TusUpload } from "tus-js-client";
import { nativeRemove, nativeStart, nativeStatus, type PickedVideo } from "@/lib/nativeUpload";
import { attachBunnyVideo, createBunnyUpload, getBunnyStatus, type BunnyUploadTicket } from "@/app/admin/bunny-actions";

export type Phase = "queued" | "preparing" | "uploading" | "processing" | "done" | "error" | "interrupted";
export type Job = {
  id: string;
  label: string;
  target: { kind: "movie" | "episode"; id: string };
  href: string;
  fileName: string;
  fileSize: number;
  /** envio feito pelo serviço nativo do app (continua com o app fechado) */
  native?: boolean;
  uri?: string;
  mime?: string;
  phase: Phase;
  pct: number;
  encode: number;
  ticket?: BunnyUploadTicket;
  error?: string;
  note?: string;
  canRetry?: boolean;
};

type Ctx = {
  enqueue: (file: PickedVideo, label: string, target: Job["target"], href: string) => string;
  active: number;
  jobs: Job[];
};
const QueueCtx = createContext<Ctx | null>(null);
const STORE = "cinebox:envios-v1";

export function useUploadQueue() {
  const c = useContext(QueueCtx);
  if (!c) throw new Error("useUploadQueue fora do UploadQueueProvider");
  return c;
}

function loadSaved(): Job[] {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return [];
    const list = JSON.parse(raw) as Job[];
    // Depois de recarregar o app, o que estava em andamento fica "interrompido" (precisa escolher o arquivo de novo).
    return list.map((j) =>
      !j.native && (j.phase === "queued" || j.phase === "preparing" || j.phase === "uploading")
        ? { ...j, phase: "interrupted" as Phase, canRetry: false }
        : j,
    );
  } catch {
    return [];
  }
}

/**
 * Fila de envios em segundo plano (painel administrativo).
 * Fica no layout geral do app: continua enquanto você navega por qualquer tela, inclusive Perfil e Configurações.
 *  • Um vídeo de cada vez (os outros esperam na fila), para a internet não ser dividida.
 *  • A tela do celular não apaga enquanto há envio (evita o Android pausar o envio).
 *  • Se o app recarregar, a fila volta e o envio retoma de onde parou ao escolher o mesmo arquivo.
 *  • Ao terminar, o vídeo é ligado sozinho ao filme/episódio.
 */
export function UploadQueueProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [open, setOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const files = useRef(new Map<string, File>());
  const uploads = useRef(new Map<string, TusUpload>());
  const started = useRef(new Set<string>());
  const jobsRef = useRef<Job[]>([]);
  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setJobs(loadSaved());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(jobs));
    } catch {
      /* sem armazenamento: a fila só não sobrevive a um recarregamento */
    }
  }, [jobs, hydrated]);

  const patch = useCallback((id: string, p: Partial<Job>) => {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...p } : j)));
  }, []);

  const run = useCallback(
    async (job: Job) => {
      if (job.native) {
        patch(job.id, { phase: "preparing", pct: 0, encode: 0, error: undefined, canRetry: false });
        const res = await createBunnyUpload(job.label || job.fileName);
        if (!res.ok) {
          patch(job.id, { phase: "error", error: res.error, canRetry: true });
          return;
        }
        const t = res.ticket;
        try {
          await nativeStart({
            id: job.id,
            uri: job.uri,
            size: job.fileSize,
            mime: job.mime || "video/mp4",
            title: job.label || job.fileName,
            signature: t.signature,
            expire: t.expire,
            videoId: t.videoId,
            libraryId: t.libraryId,
            kind: job.target.kind,
            targetId: job.target.id,
            playbackUrl: t.playbackUrl,
            siteUrl: window.location.origin,
          });
          patch(job.id, { ticket: t, phase: "uploading" });
        } catch {
          patch(job.id, { phase: "error", error: "Não foi possível iniciar o envio no app.", canRetry: true });
        }
        return;
      }
      const file = files.current.get(job.id);
      if (!file) return;
      patch(job.id, { phase: "preparing", pct: 0, encode: 0, error: undefined, canRetry: false });

      // Reaproveita a assinatura se ainda valer (permite retomar do ponto em que parou).
      let t = job.ticket;
      if (!t || t.expire * 1000 < Date.now() + 10 * 60 * 1000) {
        const res = await createBunnyUpload(job.label || file.name);
        if (!res.ok) {
          patch(job.id, { phase: "error", error: res.error, canRetry: true });
          return;
        }
        t = res.ticket;
        patch(job.id, { ticket: t });
      }
      const ticket = t;

      const { Upload } = await import("tus-js-client");
      const up = new Upload(file, {
        endpoint: "https://video.bunnycdn.com/tusupload",
        retryDelays: [0, 3000, 5000, 10000, 20000, 30000, 60000],
        chunkSize: 8 * 1024 * 1024,
        headers: {
          AuthorizationSignature: ticket.signature,
          AuthorizationExpire: String(ticket.expire),
          VideoId: ticket.videoId,
          LibraryId: ticket.libraryId,
        },
        metadata: { filetype: file.type, title: job.label || file.name },
        onProgress: (sent, total) => patch(job.id, { pct: Math.round((sent / total) * 100) }),
        onError: () =>
          patch(job.id, { phase: "error", error: "O envio falhou. Verifique a internet e tente de novo.", canRetry: true }),
        onSuccess: async () => {
          uploads.current.delete(job.id);
          files.current.delete(job.id);
          const att = await attachBunnyVideo(job.target.kind, job.target.id, ticket.playbackUrl);
          if (!att.ok) {
            patch(job.id, { phase: "error", error: `Enviado, mas não foi possível ligar ao título: ${att.error}`, canRetry: false });
            return;
          }
          patch(job.id, { phase: "processing", pct: 100 });
        },
      });
      uploads.current.set(job.id, up);
      patch(job.id, { phase: "uploading" });
      try {
        const previous = await up.findPreviousUploads();
        if (previous.length > 0) up.resumeFromPreviousUpload(previous[0]);
      } catch {
        /* sem retomada: começa do início */
      }
      up.start();
    },
    [patch],
  );

  const enqueue = useCallback<Ctx["enqueue"]>((file, label, target, href) => {
    const job: Job = {
      id: crypto.randomUUID(),
      label,
      target,
      href,
      fileName: file.name,
      fileSize: file.size,
      native: Boolean(file.uri && !file.file),
      uri: file.uri,
      mime: file.mime,
      phase: "queued",
      pct: 0,
      encode: 0,
    };
    if (file.file) files.current.set(job.id, file.file);
    setJobs((l) => [...l, job]);
    setOpen(true);
    return job.id;
  }, []);

  // Até 2 envios ao mesmo tempo: quando há vaga, começa o próximo da fila.
  const busy = jobs.filter((j) => !j.native && (j.phase === "preparing" || j.phase === "uploading")).length >= 2;
  const nextJob = jobs.find((j) => j.phase === "queued" && !j.native);
  const nextNative = jobs.find((j) => j.phase === "queued" && j.native);
  useEffect(() => {
    if (busy || !nextJob || started.current.has(nextJob.id)) return;
    started.current.add(nextJob.id);
    void run(nextJob);
  }, [busy, nextJob, run]);

  // Envios nativos: vão direto para o serviço do app, que cuida da fila (mesmo com o app fechado).
  useEffect(() => {
    if (!nextNative || started.current.has(nextNative.id)) return;
    started.current.add(nextNative.id);
    void run(nextNative);
  }, [nextNative, run]);

  // Acompanha o serviço nativo (andamento, fim e erros), inclusive de envios feitos com o app fechado.
  const nativeKey = jobs
    .filter((j) => j.native && (j.phase === "uploading" || j.phase === "error" || j.phase === "interrupted"))
    .map((j) => j.id)
    .join(",");
  useEffect(() => {
    if (!hydrated || !nativeKey) return;
    let stop = false;
    const tick = async () => {
      let list;
      try {
        list = await nativeStatus();
      } catch {
        return;
      }
      if (stop) return;
      for (const j of jobsRef.current) {
        if (!j.native || (j.phase !== "uploading" && j.phase !== "interrupted")) continue;
        const n = list.find((x) => x.id === j.id);
        if (!n) {
          patch(j.id, { phase: "interrupted", error: undefined });
        } else if (n.state === "queued" || n.state === "uploading") {
          if (j.phase !== "uploading" || j.pct !== n.pct || j.note !== (n.note || undefined)) patch(j.id, { phase: "uploading", pct: n.pct, note: n.note || undefined });
        } else if (n.state === "attached") {
          patch(j.id, { phase: "processing", pct: 100 });
          void nativeRemove(j.id);
        } else if (n.state === "uploaded" && j.ticket) {
          // Enviado com o app fechado, mas não foi ligado ao título: liga agora.
          const att = await attachBunnyVideo(j.target.kind, j.target.id, j.ticket.playbackUrl);
          if (att.ok) {
            patch(j.id, { phase: "processing", pct: 100 });
            void nativeRemove(j.id);
          } else patch(j.id, { phase: "error", error: `Enviado, mas não foi possível ligar ao título: ${att.error}`, canRetry: false });
        } else if (n.state === "error") {
          patch(j.id, { phase: "error", error: n.error || "O envio falhou.", canRetry: true });
        }
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 2000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [hydrated, nativeKey, patch]);

  // Acompanha a conversão feita pela Bunny (a cada 5 s, só enquanto houver vídeo sendo preparado).
  const waitingKey = jobs
    .filter((j) => j.phase === "processing" && j.ticket)
    .map((j) => `${j.id}|${j.ticket!.videoId}`)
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

  const sending = jobs.filter((j) => j.phase === "queued" || j.phase === "preparing" || j.phase === "uploading").length;

  // Avisa antes de fechar e mantém a tela acesa durante o envio.
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        if (!cancelled && document.visibilityState === "visible" && "wakeLock" in navigator) {
          lock = await navigator.wakeLock.request("screen");
        }
      } catch {
        /* aparelho sem suporte: segue sem */
      }
    };
    void acquire();
    const onVisible = () => void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, [sending]);

  function cancel(j: Job) {
    void uploads.current.get(j.id)?.abort(true);
    uploads.current.delete(j.id);
    files.current.delete(j.id);
    if (j.native) void nativeRemove(j.id).catch(() => {});
    setJobs((l) => l.filter((x) => x.id !== j.id));
  }
  function dismiss(j: Job) {
    setJobs((l) => l.filter((x) => x.id !== j.id));
  }
  function resume(j: Job, file: File | undefined) {
    if (!file) return;
    if (file.size !== j.fileSize) {
      patch(j.id, { error: "Esse não é o mesmo arquivo. Escolha o mesmo vídeo de antes." });
      return;
    }
    files.current.set(j.id, file);
    started.current.delete(j.id);
    patch(j.id, { phase: "queued", error: undefined });
  }

  const value = useMemo(() => ({ enqueue, active: sending, jobs }), [enqueue, sending, jobs]);

  return (
    <QueueCtx.Provider value={value}>
      {children}
      {jobs.length > 0 && (
        <aside
          aria-label="Envios de vídeo"
          className="fixed inset-x-3 bottom-[5.5rem] z-[60] mx-auto max-w-md rounded-2xl border border-gold-500/40 bg-ink-900/97 shadow-2xl backdrop-blur md:bottom-4"
        >
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-gold-300"
            aria-expanded={open}
          >
            <span className="flex items-center gap-2">
              <UploadCloud size={16} /> Envios de vídeo ({jobs.length})
              {sending > 0 && <span className="text-xs font-normal text-zinc-400">· {sending} em andamento</span>}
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
                    {j.phase === "queued" || j.phase === "preparing" || j.phase === "uploading" ? (
                      <button type="button" onClick={() => cancel(j)} aria-label="Cancelar envio" className="text-red-300">
                        <X size={16} />
                      </button>
                    ) : (
                      <button type="button" onClick={() => dismiss(j)} aria-label="Fechar" className="text-zinc-500">
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {j.phase === "queued" && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                      <Clock size={13} /> Na fila: começa quando o envio anterior terminar.
                    </p>
                  )}
                  {j.phase === "preparing" && (
                    <p className="mt-1 flex items-center gap-2 text-xs text-zinc-400">
                      <Loader2 size={13} className="animate-spin" /> Preparando…
                    </p>
                  )}
                  {j.phase === "uploading" && (
                    <>
                      <p className="mt-1 text-xs text-zinc-400">Enviando… {j.pct}%</p>
                      {j.note && <p className="mt-1 text-xs text-amber-300">{j.note}</p>}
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
                  {j.phase === "interrupted" && (
                    <div className="mt-1">
                      <p className="text-xs text-amber-300">
                        Envio interrompido (o app foi recarregado). Escolha o <b>mesmo vídeo</b> para continuar de onde parou.
                      </p>
                      <label className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs text-gold-300">
                        <RotateCw size={12} /> Escolher o vídeo e continuar
                        <input
                          type="file"
                          accept="video/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            resume(j, f);
                          }}
                        />
                      </label>
                      {j.error && (
                        <p role="alert" className="mt-1 text-xs text-red-300">
                          {j.error}
                        </p>
                      )}
                    </div>
                  )}
                  {j.phase === "error" && (
                    <div className="mt-1">
                      <p role="alert" className="text-xs text-red-300">
                        {j.error}
                      </p>
                      {j.canRetry && (
                        <button
                          type="button"
                          onClick={() => {
                            if (j.native) {
                              // Novo pedido de envio (nova autorização), recomeçando com segurança.
                              started.current.delete(j.id);
                              patch(j.id, { phase: "queued", ticket: undefined, error: undefined });
                              return;
                            }
                            started.current.delete(j.id);
                            patch(j.id, { phase: "queued" });
                          }}
                          className="mt-1 flex items-center gap-1 text-xs text-gold-300"
                        >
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
