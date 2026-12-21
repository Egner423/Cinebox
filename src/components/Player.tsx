"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type Hls from "hls.js";
import {
  ArrowLeft,
  Captions,
  Cast,
  Crop,
  Flag,
  Gauge,
  FastForward,
  Headphones,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import { cn, formatClock } from "@/lib/utils";
import { useCast } from "@/lib/cast";
import { saveAudioDelay, saveIntro } from "@/app/admin/actions";
import { isTvMode, moveFocus } from "@/lib/tv";
import { enterCinemaMode, exitCinemaMode, hasNativeImmersive } from "@/lib/immersive";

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
  /** atraso do áudio definido pelo admin para este vídeo (ms) */
  audioDelayMs?: number;
  isAdmin?: boolean;
  /** abertura do episódio (segundos): mostra o botão "Pular abertura" */
  introStart?: number | null;
  introEnd?: number | null;
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const AUDIO_DELAYS = [0, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000];

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type Opt = { index: number; label: string };
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };
type MenuName = "cast" | "intro" | "audio" | "speed" | "quality" | "subs" | "fit" | "report" | null;
const PROBLEMS: Array<{ kind: string; label: string }> = [
  { kind: "travando", label: "Está travando" },
  { kind: "sem_audio", label: "Sem áudio" },
  { kind: "sem_imagem", label: "Sem imagem" },
  { kind: "legenda", label: "Legenda errada" },
  { kind: "outro", label: "Outro problema" },
];
type FitMode = "contain" | "cover" | "zoom";
const FIT_LABEL: Record<FitMode, string> = { contain: "Ajustar (inteiro)", cover: "Preencher tela", zoom: "Ampliar (corta bordas pretas)" };

export function Player(props: PlayerProps) {
  const { userId, titleId, episodeId, title, subtitle, src, format, startAt, backHref, nextHref, nextEpisodeId, nextLabel, isAdmin } = props;
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef(0);
  const playingRef = useRef(false);
  const lastTap = useRef<{ t: number; zone: number } | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const gestureTried = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  // Atraso do áudio (ms): vem do admin; cada pessoa pode ajustar no aparelho (fica salvo por vídeo).
  const [audioDelay, setAudioDelay] = useState(props.audioDelayMs ?? 0);
  const [mseReady, setMseReady] = useState(false);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const delayNodeRef = useRef<DelayNode | null>(null);
  // Abertura (botão "Pular abertura"); o admin pode marcar o início e o fim vendo o vídeo.
  const [introStart, setIntroStart] = useState<number | null>(props.introStart ?? null);
  const [introEnd, setIntroEnd] = useState<number | null>(props.introEnd ?? null);
  const [introNote, setIntroNote] = useState<string | null>(null);
  const delayKey = `cb:adelay:${episodeId ?? titleId}`;
  const [showUI, setShowUI] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [menu, setMenu] = useState<MenuName>(null);
  const [fit, setFit] = useState<FitMode>("contain");

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem("cinebox:player-fit");
        if (saved === "cover" || saved === "zoom") setFit(saved);
      } catch {
        /* sem armazenamento: segue no padrão */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function pickFit(m: FitMode) {
    setFit(m);
    setMenu(null);
    try {
      localStorage.setItem("cinebox:player-fit", m);
    } catch {
      /* ignora */
    }
  }
  const cast = useCast({
    src,
    format,
    title: subtitle ? `${title} · ${subtitle}` : title,
    getPosition: () => videoRef.current?.currentTime ?? 0,
    onStop: (pos) => {
      const v = videoRef.current;
      if (v && pos > 0) v.currentTime = pos;
    },
  });
  const casting = cast.casting;
  const [levels, setLevels] = useState<Opt[]>([]);
  const [level, setLevel] = useState(-1);
  const [subs, setSubs] = useState<Opt[]>([]);
  const [sub, setSub] = useState(-1);
  const [needsTap, setNeedsTap] = useState(false);
  const [upNext, setUpNext] = useState<number | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [stallHint, setStallHint] = useState(false);
  const stalls = useRef<number[]>([]);
  const hintShown = useRef(false);
  const reported = useRef(false);

  async function reportProblem(kind: string) {
    setMenu(null);
    setStallHint(false);
    const { error: err } = await getBrowserClient().rpc("report_video_problem", {
      p_title_id: titleId,
      p_episode_id: episodeId,
      p_kind: kind,
    });
    reported.current = !err;
    setFlash(err ? "Não foi possível enviar. Tente de novo." : "Aviso enviado. Obrigado!");
    window.setTimeout(() => setFlash(null), 2200);
  }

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

  // ---------- autorização de assistir (vale só enquanto o player está aberto) ----------
  // Ao fechar o filme, a autorização termina: para voltar, o usuário vê um anúncio de novo.
  // Se o app for fechado à força, ela expira sozinha em ~100 s sem renovação.
  useEffect(() => {
    const sb = getBrowserClient();
    const args = { p_title_id: titleId, p_episode_id: episodeId };
    let token: string | null = null;
    const loadToken = async () => {
      const { data } = await sb.auth.getSession();
      token = data.session?.access_token ?? null;
    };
    void loadToken();
    const id = window.setInterval(() => {
      void loadToken().then(() => sb.rpc("touch_watch", args));
    }, 30000);
    const end = () => {
      if (!token) return;
      void fetch(`${supabaseUrl()}/rest/v1/rpc/end_watch`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: supabaseKey(), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(args),
      }).catch(() => {});
    };
    window.addEventListener("pagehide", end);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", end);
      end();
    };
  }, [titleId, episodeId]);

  // ---------- atraso do áudio (só HLS pelo hls.js, que é do mesmo domínio e permite o Web Audio) ----------
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(delayKey);
        if (saved !== null && Number.isFinite(Number(saved))) setAudioDelay(Math.max(0, Math.min(3000, Number(saved))));
      } catch {
        /* sem armazenamento: usa o valor do admin */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [delayKey]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !mseReady || format !== "hls") return;
    if (audioDelay <= 0 && !delayNodeRef.current) return;
    if (!audioCtxRef.current) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const source = ctx.createMediaElementSource(v);
        const node = ctx.createDelay(3);
        source.connect(node);
        node.connect(ctx.destination);
        audioCtxRef.current = ctx;
        delayNodeRef.current = node;
      } catch {
        return;
      }
    }
    if (delayNodeRef.current) delayNodeRef.current.delayTime.value = audioDelay / 1000;
    const resume = () => void audioCtxRef.current?.resume().catch(() => undefined);
    resume();
    v.addEventListener("play", resume);
    // O navegador pode manter o áudio pausado até o primeiro toque ou tecla: retoma nesse momento.
    document.addEventListener("pointerdown", resume);
    document.addEventListener("keydown", resume);
    return () => {
      v.removeEventListener("play", resume);
      document.removeEventListener("pointerdown", resume);
      document.removeEventListener("keydown", resume);
    };
  }, [audioDelay, mseReady, format]);

  useEffect(
    () => () => {
      void audioCtxRef.current?.close().catch(() => undefined);
      audioCtxRef.current = null;
      delayNodeRef.current = null;
    },
    [],
  );

  // ---------- fonte do vídeo (MP4 direto ou HLS) ----------
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let hls: Hls | null = null;
    let cancelled = false;

    if (format === "hls") {
      import("hls.js").then(({ default: HlsLib }) => {
        if (cancelled) return;
        if (!HlsLib.isSupported()) {
          // Sem MSE (ex.: iPhone): usa o HLS nativo do aparelho, se existir.
          if (v.canPlayType("application/vnd.apple.mpegurl")) v.src = src;
          else setError("Este aparelho não suporta este formato de vídeo.");
          return;
        }
        const instance = new HlsLib({ startPosition: startAt > 5 ? startAt : -1, capLevelToPlayerSize: true });
        hls = instance;
        hlsRef.current = instance;
        instance.loadSource(src);
        instance.attachMedia(v);
        instance.on(HlsLib.Events.MANIFEST_PARSED, () => {
          const seen = new Set<string>();
          const list: Opt[] = [];
          instance.levels.forEach((l, i) => {
            const label = l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`;
            if (!seen.has(label)) {
              seen.add(label);
              list.push({ index: i, label });
            }
          });
          setLevels(list.sort((a, b) => parseInt(b.label) - parseInt(a.label)));
          setMseReady(true);
        });
        const refreshSubs = () => {
          setSubs(instance.subtitleTracks.map((t, i) => ({ index: i, label: t.name || t.lang || `Legenda ${i + 1}` })));
        };
        instance.on(HlsLib.Events.SUBTITLE_TRACKS_UPDATED, refreshSubs);
        instance.on(HlsLib.Events.MANIFEST_LOADED, refreshSubs);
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
      hlsRef.current = null;
      setLevels([]);
      setSubs([]);
      v.removeAttribute("src");
      v.load();
    };
  }, [src, format, startAt]);

  // ---------- modo cinema automático: horizontal + tela inteira ----------
  useEffect(() => {
    let alive = true;
    void enterCinemaMode(containerRef.current).then((r) => {
      if (alive) setNeedsTap(r === "blocked");
    });
    return () => {
      alive = false;
      void exitCinemaMode(); // devolve a orientação anterior e as barras do Android
    };
  }, []);

  function pickQuality(index: number) {
    const h = hlsRef.current;
    if (h) h.currentLevel = index;
    setLevel(index);
    setMenu(null);
  }

  function pickSub(index: number) {
    const h = hlsRef.current;
    if (h) {
      h.subtitleTrack = index;
      h.subtitleDisplay = index >= 0;
    }
    setSub(index);
    setMenu(null);
  }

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

  // Navegador: o primeiro toque (em qualquer lugar do player) libera a tela cheia (exigência de segurança do navegador).
  function firstGesture() {
    if (gestureTried.current || hasNativeImmersive() || document.fullscreenElement) return;
    gestureTried.current = true;
    void enterCinemaMode(containerRef.current).then((r) => setNeedsTap(r === "blocked"));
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
    if (menu) {
      setMenu(null);
      return;
    }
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
    bump();

    // TV: cima/baixo/esquerda/direita navegam entre os botões do player (a barra de tempo e o volume ficam com esquerda/direita).
    if (isTvMode()) {
      const dir = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key] as "up" | "down" | "left" | "right" | undefined;
      if (dir) {
        const t = e.target as HTMLElement;
        const nothingFocused = t === e.currentTarget || t === v;
        const horizontal = dir === "left" || dir === "right";
        if (nothingFocused && !horizontal) {
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLElement>('input[aria-label="Posição do vídeo"]')?.focus();
          return;
        }
        if (!nothingFocused) {
          if (horizontal && t instanceof HTMLInputElement && t.type === "range") return; // a própria barra faz o avanço/volume
          e.preventDefault();
          moveFocus(e.currentTarget as HTMLElement, dir);
          return;
        }
      }
    }
    switch (e.key) {
      case "Enter": // botão central (OK) do controle remoto
        if (e.target === e.currentTarget || e.target === v) {
          e.preventDefault();
          toggle();
        }
        break;
      case "MediaPlayPause":
      case "MediaPlay":
      case "MediaPause":
        e.preventDefault();
        toggle();
        break;
      case "MediaFastForward":
        skip(30);
        break;
      case "MediaRewind":
        skip(-30);
        break;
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
        if (isTvMode()) break; // na TV, cima/baixo navegam entre os botões; o volume é o da própria TV
        e.preventDefault();
        v.volume = Math.min(1, v.volume + 0.1);
        break;
      case "ArrowDown":
        if (isTvMode()) break;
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

  // Na TV, o controle remoto precisa já estar "dentro" do player para o OK e as setas funcionarem.
  useEffect(() => {
    if (isTvMode()) containerRef.current?.focus();
  }, []);

  const playedPct = duration > 0 ? (current / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;
  const ui = showUI || !playing;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClickCapture={firstGesture}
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
        onWaiting={() => {
          setLoading(true);
          // Várias paradas seguidas: oferece avisar o administrador.
          const now = Date.now();
          stalls.current = [...stalls.current.filter((t) => now - t < 60000), now];
          if (stalls.current.length >= 4 && !hintShown.current && !reported.current) {
            hintShown.current = true;
            setStallHint(true);
            window.setTimeout(() => setStallHint(false), 12000);
          }
        }}
        onCanPlay={() => setLoading(false)}
        onPlaying={() => setLoading(false)}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
        onEnded={handleEnded}
        onError={() => {
          setError("Não foi possível carregar o vídeo. Verifique sua conexão.");
          window.dispatchEvent(new Event("cinebox:network-problem"));
        }}
        className={cn("h-full w-full", fit === "contain" ? "object-contain" : "object-cover", fit === "zoom" && "scale-[1.3]")}
      />

      {audioNote && (
        <div role="status" className="absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full bg-black/80 px-4 py-2 text-xs text-white">
          {audioNote}
        </div>
      )}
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
      {introStart !== null && introEnd !== null && current >= introStart && current < introEnd - 1 && (
        <button
          type="button"
          autoFocus={isTvMode()}
          onClick={() => {
            const v = videoRef.current;
            if (v) {
              v.currentTime = introEnd;
              setCurrent(introEnd);
            }
          }}
          className="absolute bottom-28 right-4 z-30 flex items-center gap-2 rounded-lg border border-white/40 bg-black/70 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white hover:text-black active:scale-95 sm:right-8"
        >
          <SkipForward size={18} /> Pular abertura
        </button>
      )}
      {introNote && (
        <p className="absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full bg-black/80 px-4 py-2 text-xs text-gold-200">{introNote}</p>
      )}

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
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const v = videoRef.current;
              if (!v) return;
              v.volume = Number(e.target.value);
              v.muted = Number(e.target.value) === 0;
              bump();
            }}
            aria-label="Volume"
            className="hidden h-1.5 w-20 cursor-pointer appearance-none rounded-full bg-white/25 accent-[#e8c266] sm:block"
          />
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
            {subs.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu((m) => (m === "subs" ? null : "subs"))}
                  aria-label="Legendas"
                  aria-expanded={menu === "subs"}
                  className={cn("grid h-10 w-10 place-items-center rounded-full hover:bg-white/10", sub >= 0 && "text-gold-300")}
                >
                  <Captions size={20} />
                </button>
                {menu === "subs" && (
                  <MenuList>
                    <MenuItem active={sub === -1} onClick={() => pickSub(-1)}>
                      Desativadas
                    </MenuItem>
                    {subs.map((t) => (
                      <MenuItem key={t.index} active={sub === t.index} onClick={() => pickSub(t.index)}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </MenuList>
                )}
              </div>
            )}
            {levels.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu((m) => (m === "quality" ? null : "quality"))}
                  aria-label="Qualidade"
                  aria-expanded={menu === "quality"}
                  className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
                >
                  <Settings size={20} />
                </button>
                {menu === "quality" && (
                  <MenuList>
                    <MenuItem active={level === -1} onClick={() => pickQuality(-1)}>
                      Automática
                    </MenuItem>
                    {levels.map((l) => (
                      <MenuItem key={l.index} active={level === l.index} onClick={() => pickQuality(l.index)}>
                        {l.label}
                      </MenuItem>
                    ))}
                  </MenuList>
                )}
              </div>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "speed" ? null : "speed"))}
                aria-label="Velocidade"
                aria-expanded={menu === "speed"}
                className="flex h-10 items-center gap-1 rounded-full px-3 text-xs hover:bg-white/10"
              >
                <Gauge size={18} /> {rate}x
              </button>
              {menu === "speed" && (
                <MenuList>
                  {SPEEDS.map((sp) => (
                    <MenuItem
                      key={sp}
                      active={sp === rate}
                      onClick={() => {
                        const v = videoRef.current;
                        if (v) v.playbackRate = sp;
                        setMenu(null);
                      }}
                    >
                      {sp}x
                    </MenuItem>
                  ))}
                </MenuList>
              )}
            </div>
            {isAdmin && episodeId && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu((m) => (m === "intro" ? null : "intro"))}
                  aria-label="Marcar abertura"
                  aria-expanded={menu === "intro"}
                  className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
                >
                  <FastForward size={18} />
                </button>
                {menu === "intro" && (
                  <MenuList>
                    <li className="max-w-56 px-3 pb-1 text-[11px] text-zinc-400">
                      Abertura: {introStart !== null && introEnd !== null ? `${formatClock(introStart)} a ${formatClock(introEnd)}` : "não marcada"}
                    </li>
                    <MenuItem active={false} onClick={() => { setIntroStart(Math.floor(videoRef.current?.currentTime ?? 0)); setMenu(null); }}>
                      Início da abertura = agora
                    </MenuItem>
                    <MenuItem active={false} onClick={() => { setIntroEnd(Math.floor(videoRef.current?.currentTime ?? 0)); setMenu(null); }}>
                      Fim da abertura = agora
                    </MenuItem>
                    {(["episode", "season"] as const).map((scope) => (
                      <MenuItem
                        key={scope}
                        active={false}
                        onClick={async () => {
                          if (introStart === null || introEnd === null || introEnd <= introStart) {
                            setIntroNote("Marque o início e o fim (o fim precisa ser depois do início).");
                          } else {
                            const r = await saveIntro(episodeId, introStart, introEnd, scope === "season");
                            setIntroNote(r.ok ? (scope === "season" ? "Salvo na temporada toda." : "Salvo neste episódio.") : "Não foi possível salvar.");
                          }
                          window.setTimeout(() => setIntroNote(null), 3500);
                          setMenu(null);
                        }}
                      >
                        {scope === "season" ? "Salvar na temporada toda" : "Salvar só neste episódio"}
                      </MenuItem>
                    ))}
                    <MenuItem
                      active={false}
                      onClick={async () => {
                        const r = await saveIntro(episodeId, null, null, false);
                        if (r.ok) {
                          setIntroStart(null);
                          setIntroEnd(null);
                        }
                        setIntroNote(r.ok ? "Marcação apagada." : "Não foi possível apagar.");
                        window.setTimeout(() => setIntroNote(null), 3000);
                        setMenu(null);
                      }}
                    >
                      Apagar marcação
                    </MenuItem>
                  </MenuList>
                )}
              </div>
            )}
            {format === "hls" && mseReady && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu((m) => (m === "audio" ? null : "audio"))}
                  aria-label="Sincronizar áudio"
                  aria-expanded={menu === "audio"}
                  className="flex h-10 items-center gap-1 rounded-full px-3 text-xs hover:bg-white/10"
                >
                  <Headphones size={18} /> {audioDelay > 0 ? `+${(audioDelay / 1000).toFixed(1)}s` : ""}
                </button>
                {menu === "audio" && (
                  <MenuList>
                    <li className="max-w-52 px-3 pb-1 text-[11px] text-zinc-400">Se o som vem ANTES da imagem, atrase o áudio:</li>
                    {AUDIO_DELAYS.map((d) => (
                      <MenuItem
                        key={d}
                        active={d === audioDelay}
                        onClick={() => {
                          setAudioDelay(d);
                          try {
                            localStorage.setItem(delayKey, String(d));
                          } catch {
                            /* ignora */
                          }
                          setMenu(null);
                        }}
                      >
                        {d === 0 ? "Sem ajuste" : `Atrasar ${(d / 1000).toFixed(1)} s`}
                      </MenuItem>
                    ))}
                    {isAdmin && (
                      <MenuItem
                        active={false}
                        onClick={async () => {
                          const r = await saveAudioDelay(titleId, episodeId, audioDelay);
                          setAudioNote(r.ok ? "Ajuste salvo para todos." : "Não foi possível salvar.");
                          window.setTimeout(() => setAudioNote(null), 3000);
                          setMenu(null);
                        }}
                      >
                        Salvar este ajuste para todos
                      </MenuItem>
                    )}
                  </MenuList>
                )}
              </div>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "report" ? null : "report"))}
                aria-label="Reportar problema"
                aria-expanded={menu === "report"}
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
              >
                <Flag size={18} />
              </button>
              {menu === "report" && (
                <MenuList>
                  <li className="px-3 py-1 text-[11px] uppercase tracking-wide text-zinc-500">Reportar problema</li>
                  {PROBLEMS.map((p) => (
                    <MenuItem key={p.kind} active={false} onClick={() => void reportProblem(p.kind)}>
                      {p.label}
                    </MenuItem>
                  ))}
                </MenuList>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => (m === "fit" ? null : "fit"))}
                aria-label="Preencher tela"
                aria-expanded={menu === "fit"}
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
              >
                <Crop size={18} />
              </button>
              {menu === "fit" && (
                <MenuList>
                  {(Object.keys(FIT_LABEL) as FitMode[]).map((m) => (
                    <MenuItem key={m} active={fit === m} onClick={() => pickFit(m)}>
                      {FIT_LABEL[m]}
                    </MenuItem>
                  ))}
                </MenuList>
              )}
            </div>
            {cast.available && !isTvMode() && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenu((m) => (m === "cast" ? null : "cast"))}
                  aria-label="Transmitir para a TV"
                  aria-expanded={menu === "cast"}
                  className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"
                >
                  <Cast size={20} />
                </button>
                {menu === "cast" && (
                  <MenuList>
                    <MenuItem
                      active={false}
                      onClick={() => {
                        setMenu(null);
                        videoRef.current?.pause();
                        void cast.open();
                      }}
                    >
                      Chromecast / Google Cast
                    </MenuItem>
                    <MenuItem
                      active={false}
                      onClick={() => {
                        setMenu(null);
                        videoRef.current?.pause();
                        void cast.openWvc().then((r) => {
                          if (!r.installed) {
                            setFlash("Instale o Web Video Caster e toque em transmitir de novo.");
                            window.setTimeout(() => setFlash(null), 5000);
                          } else if (r.copied) {
                            setFlash("Link copiado! No Web Video Caster, cole o link para transmitir.");
                            window.setTimeout(() => setFlash(null), 6000);
                          }
                        });
                      }}
                    >
                      Web Video Caster
                    </MenuItem>
                  </MenuList>
                )}
              </div>
            )}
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

      {casting && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-black/95 px-6 text-center">
          <Cast size={40} className="text-gold-400" />
          <p className="text-lg font-semibold text-white">Transmitindo para {cast.status.deviceName ?? "a TV"}</p>
          <p className="max-w-xs truncate text-sm text-zinc-400">{title}</p>
          <p className="text-sm tabular-nums text-zinc-300">
            {formatClock(cast.status.position ?? 0)} / {formatClock(cast.status.duration ?? 0)}
          </p>
          <div className="flex items-center gap-4">
            <button type="button" aria-label="Voltar 10 segundos" onClick={() => void cast.send("seek", { position: Math.max(0, (cast.status.position ?? 0) - 10) })} className="grid h-12 w-12 place-items-center rounded-full bg-white/10 active:scale-95">
              <RotateCcw size={22} />
            </button>
            <button
              type="button"
              aria-label={cast.status.playing ? "Pausar" : "Reproduzir"}
              onClick={() => void cast.send(cast.status.playing ? "pause" : "play")}
              className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 text-black active:scale-95"
            >
              {cast.status.playing ? <Pause size={28} /> : <Play size={28} />}
            </button>
            <button type="button" aria-label="Avançar 10 segundos" onClick={() => void cast.send("seek", { position: (cast.status.position ?? 0) + 10 })} className="grid h-12 w-12 place-items-center rounded-full bg-white/10 active:scale-95">
              <RotateCw size={22} />
            </button>
          </div>
          <button type="button" onClick={() => void cast.send("stop")} className="rounded-full border border-white/20 px-5 py-2 text-sm text-zinc-200 active:scale-95">
            Parar transmissão
          </button>
        </div>
      )}

      {stallHint && (
        <div className="absolute inset-x-0 top-16 z-10 flex justify-center px-4">
          <button
            type="button"
            onClick={() => void reportProblem("travando")}
            className="animate-fade-in rounded-full border border-gold-500/50 bg-black/80 px-4 py-2 text-xs text-gold-200 active:scale-95"
          >
            O vídeo está travando? Toque aqui para avisar o administrador
          </button>
        </div>
      )}

      {needsTap && !fullscreen && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center">
          <span className="animate-fade-in rounded-full border border-gold-500/50 bg-black/75 px-4 py-1.5 text-xs text-gold-200">
            Toque na tela para abrir em tela cheia na horizontal
          </span>
        </div>
      )}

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

function MenuList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="absolute bottom-12 right-0 max-h-56 min-w-28 overflow-y-auto rounded-xl border border-white/10 bg-ink-800/95 py-1 backdrop-blur">
      {children}
    </ul>
  );
}

function MenuItem({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={cn("w-full whitespace-nowrap px-3 py-1.5 text-left text-sm hover:bg-white/10", active && "text-gold-300")}
      >
        {children}
      </button>
    </li>
  );
}
