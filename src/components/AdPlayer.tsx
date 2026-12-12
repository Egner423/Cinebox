"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ExternalLink, Play, Volume2, VolumeX } from "lucide-react";
import type { AdRow } from "@/lib/database.types";
import { storageUrl } from "@/lib/images";

export type AdData = Pick<
  AdRow,
  "title" | "description" | "media_type" | "media_path" | "duration_seconds" | "link_url"
>;

/**
 * Player próprio de anúncios: imagem ou vídeo, título, descrição, barra de progresso,
 * tempo restante e link opcional. Não tem botão de pular nem controle de avanço.
 * O tempo exibido aqui é só visual; quem libera o conteúdo é o servidor (complete_ad).
 */
export function AdPlayer({
  ad,
  onFinished,
  action,
  preview = false,
}: {
  ad: AdData;
  onFinished?: () => void;
  action?: React.ReactNode;
  preview?: boolean;
}) {
  const duration = Math.max(1, ad.duration_seconds);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(true);
  const [needsTap, setNeedsTap] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const firedRef = useRef(false);

  const src = storageUrl("ads", ad.media_path);
  const finished = elapsed >= duration - 0.05;
  const remaining = Math.max(0, Math.ceil(duration - elapsed));
  const pct = Math.min(100, (elapsed / duration) * 100);

  // Anúncio de imagem: o relógio só avança com a aba visível.
  useEffect(() => {
    if (ad.media_type !== "image" || finished) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) setElapsed((e) => Math.min(duration, e + (now - last) / 1000));
      last = now;
    }, 250);
    return () => window.clearInterval(id);
  }, [ad.media_type, duration, finished]);

  useEffect(() => {
    if (finished && !firedRef.current) {
      firedRef.current = true;
      onFinished?.();
    }
  }, [finished, onFinished]);

  function tryPlay() {
    const v = videoRef.current;
    if (!v) return;
    v.play().then(
      () => setNeedsTap(false),
      () => setNeedsTap(true),
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black ring-1 ring-gold-500/30">
        {ad.media_type === "video" ? (
          <video
            ref={videoRef}
            src={src}
            autoPlay
            muted={muted}
            playsInline
            disablePictureInPicture
            controlsList="nodownload noplaybackrate noremoteplayback"
            onLoadedMetadata={tryPlay}
            onTimeUpdate={(e) => setElapsed(Math.min(duration, e.currentTarget.currentTime))}
            onEnded={() => setElapsed(duration)}
            onPlaying={() => setNeedsTap(false)}
            onContextMenu={(e) => e.preventDefault()}
            className="h-full w-full object-contain"
          />
        ) : (
          <Image src={src} alt={ad.title} fill unoptimized sizes="100vw" className="object-contain" />
        )}

        <span className="absolute left-3 top-3 rounded-md bg-black/70 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-gold-300 backdrop-blur">
          Anúncio
        </span>

        {ad.media_type === "video" && (
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Ativar som" : "Silenciar"}
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white backdrop-blur"
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        )}

        {needsTap && (
          <button
            type="button"
            onClick={tryPlay}
            className="absolute inset-0 grid place-items-center bg-black/60"
            aria-label="Iniciar anúncio"
          >
            <span className="grid h-16 w-16 place-items-center rounded-full bg-gold-500 text-black">
              <Play size={28} fill="currentColor" />
            </span>
          </button>
        )}
      </div>

      <div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Math.floor(elapsed)}
          aria-label="Progresso do anúncio"
          className="h-1.5 overflow-hidden rounded-full bg-white/15"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600 transition-[width] duration-200 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-zinc-400">
          <span>{finished ? "Anúncio concluído" : `Seu conteúdo começa em ${remaining}s`}</span>
          {preview && <span className="text-gold-400">Prévia</span>}
        </div>
      </div>

      <div className="text-center">
        <h2 className="font-display text-xl text-white">{ad.title}</h2>
        {ad.description && <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-400">{ad.description}</p>}
        {ad.link_url && (
          <a
            href={ad.link_url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-500/50 px-4 py-2 text-sm text-gold-300 transition hover:bg-gold-500/10"
          >
            Saiba mais <ExternalLink size={14} />
          </a>
        )}
      </div>

      {action && <div className="flex flex-col items-center gap-2">{action}</div>}
    </div>
  );
}
