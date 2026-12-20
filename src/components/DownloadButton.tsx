"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Download, Loader2 } from "lucide-react";
import { getDownloadSource } from "@/app/downloads/actions";
import {
  DOWNLOAD_DAYS,
  MAX_DOWNLOADS,
  downloadId,
  getQuality,
  offlineAvailable,
  offlineList,
  offlineStart,
  type OfflineItem,
} from "@/lib/offline";
import { cn } from "@/lib/utils";

/** Botão "Baixar" (só aparece no app Android). Premium: baixa; os demais veem o convite. */
export function DownloadButton({
  titleId,
  episodeId = null,
  compact = false,
}: {
  titleId: string;
  episodeId?: string | null;
  compact?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [item, setItem] = useState<OfflineItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const id = downloadId(titleId, episodeId);

  useEffect(() => {
    const t = window.setTimeout(() => setShow(offlineAvailable()), 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!show) return;
    let stop = false;
    const tick = async () => {
      try {
        const list = await offlineList();
        if (!stop) setItem(list.find((i) => i.id === id) ?? null);
      } catch {
        /* sem app */
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 2500);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [show, id]);

  if (!show) return null;

  async function start() {
    setMsg("");
    setBusy(true);
    try {
      const list = await offlineList();
      if (!list.some((i) => i.id === id) && list.length >= MAX_DOWNLOADS) {
        setMsg(`Limite de ${MAX_DOWNLOADS} downloads. Apague algum em "Meus downloads".`);
        return;
      }
      const r = await getDownloadSource(titleId, episodeId);
      if (!r.ok) {
        setMsg(r.premium ? "premium" : r.error);
        return;
      }
      await offlineStart({
        id,
        src: r.src,
        title: r.title,
        subtitle: r.subtitle,
        referer: r.referer,
        quality: getQuality(),
        titleId,
        episodeId: episodeId ?? "",
        audioDelayMs: r.audioDelayMs,
        days: DOWNLOAD_DAYS,
      });
    } catch {
      setMsg("Não foi possível iniciar o download.");
    } finally {
      setBusy(false);
    }
  }

  const state = item?.state;
  let label = "Baixar";
  let icon = <Download size={compact ? 16 : 18} />;
  if (busy || state === "queued") icon = <Loader2 size={compact ? 16 : 18} className="animate-spin" />;
  if (state === "downloading") label = `${item?.pct ?? 0}%`;
  if (state === "done") {
    label = "Baixado";
    icon = <Check size={compact ? 16 : 18} />;
  }
  if (state === "error") label = "Tentar de novo";

  const cls = compact
    ? "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-zinc-300 transition hover:text-gold-300 active:scale-95"
    : "flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10 active:scale-95";

  return (
    <div className={cn(!compact && "flex flex-col items-center md:items-start")}>
      <button
        type="button"
        aria-label={`Baixar (${label})`}
        title={label}
        disabled={busy || state === "downloading" || state === "queued" || state === "done"}
        onClick={start}
        className={cn(cls, state === "done" && "border-emerald-500/40 text-emerald-300", "disabled:opacity-80")}
      >
        {icon}
        {!compact && <span>{label}</span>}
        {compact && state === "downloading" && <span className="sr-only">{label}</span>}
      </button>
      {msg === "premium" ? (
        <p className="mt-2 max-w-xs text-xs text-zinc-400">
          Downloads são só para Premium.{" "}
          <Link href="/premium" className="text-gold-300 underline">
            Ver planos
          </Link>
        </p>
      ) : (
        msg && <p className="mt-2 max-w-xs text-xs text-red-300">{msg}</p>
      )}
    </div>
  );
}
