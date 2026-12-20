"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Play, Trash2 } from "lucide-react";
import {
  MAX_DOWNLOADS,
  getQuality,
  offlineAvailable,
  offlineList,
  offlineOpenPlayer,
  offlineRemove,
  offlineStart,
  setQuality,
  type OfflineItem,
} from "@/lib/offline";
import { getDownloadSource } from "@/app/downloads/actions";

function size(b: number) {
  return b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.round(b / 1e6)} MB`;
}
function expires(ms: number) {
  const d = Math.ceil((ms - Date.now()) / 86_400_000);
  return d <= 1 ? "vence hoje" : `vence em ${d} dias`;
}

export function DownloadsList() {
  const [ready, setReady] = useState(false);
  const [native, setNative] = useState(false);
  const [items, setItems] = useState<OfflineItem[]>([]);
  const [quality, setQ] = useState<480 | 720>(480);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      setItems(await offlineList());
    } catch {
      /* sem app */
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setNative(offlineAvailable());
      setQ(getQuality());
      setReady(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!native) return;
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 2500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [native, load]);

  if (!ready) return null;
  if (!native) {
    return (
      <p className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-zinc-300">
        Os downloads funcionam só no app CINEBOX para Android (celular). Instale ou atualize o app em{" "}
        <a href="/baixar" className="text-gold-300 underline">
          /baixar
        </a>
        .
      </p>
    );
  }

  async function retry(it: OfflineItem) {
    setMsg("");
    const r = await getDownloadSource(it.titleId, it.episodeId || null);
    if (!r.ok) {
      setMsg(r.error);
      return;
    }
    await offlineStart({
      id: it.id,
      src: r.src,
      title: r.title,
      subtitle: r.subtitle,
      referer: r.referer,
      quality,
      titleId: it.titleId,
      episodeId: it.episodeId,
      audioDelayMs: r.audioDelayMs,
      days: 7,
    });
    void load();
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-zinc-400">Qualidade dos próximos downloads</span>
        <div className="flex gap-2">
          {([480, 720] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuality(q);
                setQ(q);
              }}
              className={`rounded-full border px-4 py-1.5 transition active:scale-95 ${
                quality === q ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 text-zinc-300"
              }`}
            >
              {q}p
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        {items.length} de {MAX_DOWNLOADS} downloads · cada um dura 7 dias e só é válido com o Premium ativo.
      </p>
      {msg && <p className="mt-3 text-sm text-red-300">{msg}</p>}

      {items.length === 0 ? (
        <p className="mt-8 text-center text-sm text-zinc-500">
          Nada baixado ainda. Abra um filme ou episódio e toque em Baixar.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((it) => (
            <li key={it.id} className="rounded-2xl border border-white/10 bg-ink-900 p-4">
              <p className="text-sm font-semibold text-white">
                {it.title}
                {it.subtitle ? ` · ${it.subtitle}` : ""}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {it.state === "done" && `${size(it.bytes)} · ${it.height ? `${it.height}p · ` : ""}${expires(it.expiresAt)}`}
                {(it.state === "downloading" || it.state === "queued") && `Baixando… ${it.pct}%`}
                {it.state === "error" && (it.error || "Falhou.")}
              </p>
              {(it.state === "downloading" || it.state === "queued") && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full bg-gold-500 transition-all" style={{ width: `${it.pct}%` }} />
                </div>
              )}
              <div className="mt-3 flex gap-2">
                {it.state === "done" && (
                  <button
                    type="button"
                    onClick={() => void offlineOpenPlayer(it.id)}
                    className="flex items-center gap-2 rounded-full bg-gold-500 px-5 py-2 text-sm font-semibold text-black active:scale-95"
                  >
                    <Play size={15} fill="currentColor" /> Assistir
                  </button>
                )}
                {it.state === "error" && (
                  <button
                    type="button"
                    onClick={() => void retry(it)}
                    className="rounded-full border border-gold-500/50 px-5 py-2 text-sm text-gold-300 active:scale-95"
                  >
                    Tentar de novo
                  </button>
                )}
                {(it.state === "downloading" || it.state === "queued") && (
                  <Loader2 size={18} className="animate-spin self-center text-gold-400" />
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await offlineRemove(it.id);
                    void load();
                  }}
                  className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-300 active:scale-95"
                >
                  <Trash2 size={15} /> {it.state === "done" ? "Apagar" : "Cancelar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
