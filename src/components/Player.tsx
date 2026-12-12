"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type Hls from "hls.js";
import {
  ArrowLeft,
  Gauge,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn, formatClock } from "@/lib/utils";

export type PlayerProps = {
  userId: string;
  titleId: string;
  episodeId: string | null;
  title: string;
  subtitle?: string | null;
  src: string;
  format: "mp4" | "hls";
  startAt: number;
  backHref: string;
  nextHref?: string | null;
  nextEpisodeId?: string | null;
  nextLabel?: string | null;
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

export function Player(props: PlayerProps) {
  const { userId, titleId, episodeId, title, subtitle, src, format, startAt, backHref, nextHref, nextEpisodeId, nextLabel } =
    props;
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef(0);
  const playingRef = useRef(false);
  const lastTap = useRef<{ t: number; zone: number } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [showUI, setShowUI] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [upNext, setUpNext] = useState<number | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // ---------- progresso (Continuar assistindo) ----------
  const saveFrom = useCallback(
    async (
      v: HTMLVideoElement | null,
      opts?: { completed?: boolean; episodeId?: string | null; position?: number },
    ) => {
      if (!v) return;
      const d = Number.isFinite(v.duration) && v.duration > 0 ? Math.floor(v.duration) : null;
      const pos = Math.floor(opts?.position ?? v.currentTime);
      if (!opts && pos < 2) return;
      await getBrowserClient()
        .from("watch_history")
        .upsert(
          {
            user_id: userId,
            title_id: titleId,
            episode_id: opts?.episodeId !== undefined ? opts.episodeId : episodeId,
            position_seconds: pos,
            duration_seconds: d,
            completed: opts?.completed ?? (d ? pos / d >= 0.95 : false),
          },
          { onConflict: "user_id,title_id" },
        );
    },
    [userId, titleId, episodeId],
  );

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => void saveFrom(videoRef.current), 15000);
    return () => window.clearInterval(id);
  }, [playing, saveFrom]);

  useEffect(() => {
    const v = videoRef.current;
    const onHide = () => {
      if (document.visibilityState === "hidden") void saveFrom(v);
    };
    const onPageHide = () => void saveFrom(v);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void saveFrom(v);
    };
  }, [saveFrom]);

  // ---------- fonte do vídeo (MP4 direto ou HLS) ----------
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let hls: Hls | null = null;
    let cancelled = false;

    if (format === "hls" && !v.canPlayType("application/vnd.apple.mpegurl")) {
      import("hls.js").then(({ default: HlsLib }) => {
        if (cancelled) return;
        if (!HlsLib.isSupported()) {
          setError("Este aparelho não suporta este formato de vídeo.");
          return;
        }
        const instance = new HlsLib({ startPosition: startAt > 5 ? startAt : -1, capLevelToPlayerSize: true });
        hls = instance;
        instance.loadSource(src);
        instance.attachMedia(v);
        instance.on(HlsLib.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === HlsLib.ErrorTypes.NETWORK_ERROR) instance.startLoad();
          else if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR) instance.recoverMediaError();
          else setError("Não foi possível carregar o vídeo.");
        });
      });
    } else {
      v.src = src;
    }

    return () => {
      cancelled = true;
      hls?.destroy();
      v.removeAttribute("src");
      v.load();
    };
  }, [src, format, startAt]);

  // ---------- controles ----------
  const bump = useCallback(() => {
    setShowUI(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (playingRef.current) setShowUI(false);
    }, 3500);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  function toggle() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
    bump();
  }

  function skip(seconds: number) {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + seconds), v.duration);
    setFlash(seconds > 0 ? `+${seconds}s` : `${seconds}s`);
    window.setTimeout(() => setFlash(null), 700);
    bump();
  }

  function onSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Number(e.target.value);
    setCurrent(v.currentTime);
    bump();
  }

  function onSurfaceClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const zone = x < rect.width / 3 ? -1 : x > (rect.width * 2) / 3 ? 1 : 0;
    const now = Date.now();
    const last = lastTap.current;
    if (last && now - last.t < 300 && zone !== 0 && last.zone === zone) {
      lastTap.current = null;
      skip(zone * 10); // toque duplo nas laterais: ±10s
      return;
    }
    lastTap.current = { t: now, zone };
    if (showUI && playingRef.current) setShowUI(false);
    else bump();
  }

  async function toggleFullscreen() {
    const el = containerRef.current;
    const v = videoRef.current as WebkitVideo | null;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        (screen.orientation as LockableOrientation | undefined)?.unlock?.();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        await (screen.orientation as LockableOrientation | undefined)?.lock?.("landscape").catch(() => {});
      } else {
        v?.webkitEnterFullscreen?.();
      }
    } catch {
      /* o navegador pode recusar; segue em tela normal */
    }
  }

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    const v = videoRef.current;
    if (!v) return;
    switch (e.key) {
      case " ":
      case "k":
        e.preventDefault();
        toggle();
        break;
      case "ArrowRight":
      case "l":
        skip(10);
        break;
      case "ArrowLeft":
      case "j":
        skip(-10);
        break;
      case "ArrowUp":
        e.preventDefault();
        v.volume = Math.min(1, v.volume + 0.1);
        break;
      case "ArrowDown":
        e.preventDefault();
        v.volume = Math.max(0, v.volume - 0.1);
        break;
      case "m":
        v.muted = !v.muted;
        break;
      case "f":
        void toggleFullscreen();
        break;
    }
  }

  function handleEnded() {
    playingRef.current = false;
    setPlaying(false);
    setShowUI(true);
    if (nextHref && nextEpisodeId) {
      // Série: o histórico já aponta para o próximo episódio.
      void saveFrom(videoRef.current, { completed: false, episodeId: nextEpisodeId, position: 0 });
      setUpNext(8);
    } else {
      void saveFrom(videoRef.current, { completed: true });
    }
  }

  useEffect(() => {
    if (upNext === null || !nextHref) return;
    if (upNext <= 0) {
      router.push(nextHref);
      return;
    }
    const id = window.setTimeout(() => setUpNext((u) => (u === null ? null : u - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [upNext, nextHref, router]);

  const playedPct = duration > 0 ? (current / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;
  const ui = showUI || !playing;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseMove={bump}
      className={cn("relative h-full w-full select-none bg-black outline-none", !ui && "cursor-none")}
    >
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        disablePictureInPicture
        controlsList="nodownload"
        onContextMenu={(e) => e.preventDefault()}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDuration(v.duration);
          if (format === "mp4" && startAt > 5 && startAt < v.duration - 10) v.currentTime = startAt;
          void v.play().catch(() => setLoading(false));
        }}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onProgress={(e) => {
          const b = e.currentTarget.buffered;
          if (b.length) setBuffered(b.end(b.length - 1));
        }}
        onPlay={() => {
          playingRef.current = true;
          setPlaying(true);
          bump();
        }}
        onPause={() => {
          playingRef.current = false;
          setPlaying(false);
          setShowUI(true);
          void saveFrom(videoRef.current);
        }}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onPlaying={() => setLoading(false)}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
        onEnded={handleEnded}
        onError={() => setError("Não foi possível carregar o vídeo. Verifique sua conexão.")}
        className="h-full w-full object-contain"
      />

      {/* área de toque: alterna os controles; toque duplo nas laterais avança ou volta 10s */}
      <div className="absolute inset-0" onClick={onSurfaceClick} aria-hidden />

      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <Loader2 className="animate-spin text-gold-400" size={48} />
        </div>
      )}

      {flash && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="animate-fade-in rounded-full bg-black/70 px-5 py-2 font-display text-xl text-gold-300">{flash}</span>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/85 p-6 text-center">
          <div>
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="mt-4 rounded-full border border-gold-500/50 px-5 py-2 text-sm text-gold-300"
            >
              Tentar de novo
            </button>
          </div>
        </div>
      )}

      {/* topo */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 flex items-center gap-3 bg-gradient-to-b from-black/85 to-transparent px-3 pb-10 pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-300 sm:px-5",
          ui ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <Link
          href={backHref}
          aria-label="Voltar"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
        >
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0">
          <p className="truncate font-display text-base text-white sm:text-lg">{title}</p>
          {subtitle && <p className="truncate text-xs text-zinc-300">{subtitle}</p>}
        </div>
      </div>

      {/* centro */}
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center gap-8 transition-opacity duration-300 sm:gap-14",
          ui ? "opacity-100" : "opacity-0",
          "pointer-events-none",
        )}
      >
        <button
          type="button"
          onClick={() => skip(-10)}
          aria-label="Voltar 10 segundos"
          className={cn("grid h-12 w-12 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition active:scale-90", ui && "pointer-events-auto")}
        >
          <RotateCcw size={22} />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar" : "Reproduzir"}
          className={cn(
            "grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 text-black shadow-xl shadow-black/50 transition active:scale-90",
            ui && "pointer-events-auto",
          )}
        >
          {playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
        </button>
        <button
          type="button"
          onClick={() => skip(10)}
          aria-label="Avançar 10 segundos"
          className={cn("grid h-12 w-12 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition active:scale-90", ui && "pointer-events-auto")}
        >
          <RotateCw size={22} />
        </button>
      </div>

      {/* base */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-12 transition-opacity duration-300 sm:px-5",
          ui ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.5}
          value={Math.min(current, duration || 0)}
          onChange={onSeek}
          aria-label="Posição do vídeo"
          className="h-6 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-gold-300 [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gold-300 [&::-webkit-slider-thumb]:shadow-[0_0_0_4px_rgba(232,194,102,0.25)]"
          style={{
            backgroundImage: `linear-gradient(to right, #d4a93a ${playedPct}%, rgba(255,255,255,0.35) ${playedPct}%, rgba(255,255,255,0.35) ${bufferedPct}%, rgba(255,255,255,0.15) ${bufferedPct}%)`,
            backgroundSize: "100% 6px",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />
        <div className="mt-1 flex items-center gap-2 text-white sm:gap-3">
          <button type="button" onClick={toggle} aria-label={playing ? "Pausar" : "Reproduzir"} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10">
            {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button
            type="button"
            onClick={() => {
              const v = videoRef.current;
              if (v) v.muted = !v.muted;
            }}
            aria-label={muted ? "Ativar som" : "Silenciar"}
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
          >
            {muted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <span className="text-xs tabular-nums text-zinc-300">
            {formatClock(current)} / {formatClock(duration)}
          </span>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {nextHref && (
              <Link
                href={nextHref}
                aria-label={nextLabel ? `Próximo episódio: ${nextLabel}` : "Próximo episódio"}
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
              >
                <SkipForward size={20} />
              </Link>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSpeedOpen((o) => !o)}
                aria-label="Velocidade"
                aria-expanded={speedOpen}
                className="flex h-10 items-center gap-1 rounded-full px-3 text-xs hover:bg-white/10"
              >
                <Gauge size={18} /> {rate}x
              </button>
              {speedOpen && (
                <ul className="absolute bottom-12 right-0 w-24 overflow-hidden rounded-xl border border-white/10 bg-ink-800/95 py-1 backdrop-blur">
                  {SPEEDS.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => {
                          const v = videoRef.current;
                          if (v) v.playbackRate = s;
                          setSpeedOpen(false);
                        }}
                        className={cn("w-full px-3 py-1.5 text-left text-sm hover:bg-white/10", s === rate && "text-gold-300")}
                      >
                        {s}x
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
            >
              {fullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>
        </div>
      </div>

      {upNext !== null && nextHref && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/70 p-6 text-center">
          <div className="animate-fade-up">
            <p className="text-sm text-zinc-400">Próximo episódio em {Math.max(upNext, 0)}s</p>
            {nextLabel && <p className="mt-1 font-display text-xl text-white">{nextLabel}</p>}
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href={nextHref}
                className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-6 py-2.5 text-sm font-bold text-black"
              >
                Assistir agora
              </Link>
              <button
                type="button"
                onClick={() => setUpNext(null)}
                className="rounded-full border border-white/25 px-6 py-2.5 text-sm text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
