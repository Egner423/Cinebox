"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, UploadCloud, X } from "lucide-react";
import { Upload } from "tus-js-client";
import { createBunnyUpload, getBunnyStatus } from "@/app/admin/bunny-actions";
import { btnGhost } from "@/components/admin/ui";

type Phase = "idle" | "preparing" | "uploading" | "processing" | "done" | "error";

/**
 * Envia o vídeo da galeria direto do celular para a Bunny Stream (não passa pelo Supabase nem pelo GitHub).
 * O envio é retomável: se a internet cair, continua de onde parou.
 */
export function VideoUploader({
  enabled,
  titleHint,
  onUploaded,
}: {
  enabled: boolean;
  titleHint: string;
  onUploaded: (playbackUrl: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [pct, setPct] = useState(0);
  const [encode, setEncode] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const uploadRef = useRef<Upload | null>(null);
  const pollRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearInterval(pollRef.current), []);

  if (!enabled) {
    return (
      <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-500">
        Envio de vídeo pela Bunny ainda não configurado no servidor. Enquanto isso, cole o link do vídeo abaixo.
      </p>
    );
  }

  function poll(videoId: string) {
    window.clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      const s = await getBunnyStatus(videoId);
      if (!s) return;
      setEncode(s.progress);
      if (s.status === 4) {
        window.clearInterval(pollRef.current);
        setPhase("done");
      } else if (s.status === 5 || s.status === 6) {
        window.clearInterval(pollRef.current);
        setError("A Bunny não conseguiu processar este vídeo. Tente outro arquivo.");
        setPhase("error");
      }
    }, 5000);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("video/")) {
      setError("Escolha um arquivo de vídeo.");
      return;
    }
    setPhase("preparing");
    setPct(0);
    setEncode(0);
    const res = await createBunnyUpload(titleHint || file.name);
    if (!res.ok) {
      setError(res.error);
      setPhase("error");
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
      metadata: { filetype: file.type, title: titleHint || file.name },
      onProgress: (sent, total) => setPct(Math.round((sent / total) * 100)),
      onError: () => {
        setError("O envio falhou. Verifique a internet e tente de novo.");
        setPhase("error");
      },
      onSuccess: () => {
        onUploaded(t.playbackUrl);
        setPhase("processing");
        poll(t.videoId);
      },
    });
    uploadRef.current = up;
    setPhase("uploading");
    up.start();
  }

  function cancel() {
    void uploadRef.current?.abort(true);
    setPhase("idle");
    setPct(0);
  }

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-gold-500/40 bg-white/5 p-3">
      {(phase === "idle" || phase === "error" || phase === "done") && (
        <label className={btnGhost + " cursor-pointer"}>
          <UploadCloud size={16} /> {phase === "done" ? "Enviar outro vídeo" : "Enviar vídeo da galeria (Bunny)"}
          <input type="file" accept="video/*" onChange={onPick} className="sr-only" />
        </label>
      )}
      {phase === "preparing" && (
        <p className="flex items-center gap-2 text-sm text-zinc-300">
          <Loader2 size={16} className="animate-spin" /> Preparando envio…
        </p>
      )}
      {phase === "uploading" && (
        <div>
          <div className="flex items-center justify-between text-sm text-zinc-300">
            <span>Enviando… {pct}%</span>
            <button type="button" onClick={cancel} className="flex items-center gap-1 text-xs text-red-300">
              <X size={14} /> Cancelar
            </button>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-zinc-500">Mantenha esta tela aberta até terminar.</p>
        </div>
      )}
      {phase === "processing" && (
        <p className="flex items-center gap-2 text-sm text-zinc-300">
          <Loader2 size={16} className="animate-spin" /> Enviado! A Bunny está preparando o vídeo ({encode}%). O link já foi preenchido: salve o título e o filme tocará quando terminar.
        </p>
      )}
      {phase === "done" && (
        <p className="flex items-center gap-2 text-sm text-emerald-400">
          <CheckCircle2 size={16} /> Vídeo pronto para assistir. Falta apenas salvar o título.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
