"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { checkVideoBatch, type VideoCheckItem } from "@/app/admin/video-check-actions";
import { btnGold } from "@/components/admin/ui";

export function VideoChecker() {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [total, setTotal] = useState(0);
  const [checked, setChecked] = useState(0);
  const [bad, setBad] = useState<VideoCheckItem[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const stop = useRef(false);

  async function run() {
    setRunning(true);
    setDone(false);
    setErr(null);
    setBad([]);
    setChecked(0);
    stop.current = false;
    let offset: number | null = 0;
    try {
      while (offset !== null && !stop.current) {
        const r = await checkVideoBatch(offset);
        setTotal(r.total);
        setChecked((c) => c + r.items.length);
        const fails = r.items.filter((i) => !i.ok);
        if (fails.length) setBad((b) => [...b, ...fails]);
        offset = r.next;
      }
      setDone(!stop.current);
    } catch {
      setErr("A verificação foi interrompida. Tente de novo.");
    }
    setRunning(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={running} className={btnGold + " disabled:opacity-60"}>
          {running ? (
            <span className="flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Verificando…
            </span>
          ) : (
            "Verificar todos os vídeos"
          )}
        </button>
        {running && (
          <button type="button" onClick={() => (stop.current = true)} className="text-sm text-zinc-400 underline">
            Parar
          </button>
        )}
        {total > 0 && (
          <span className="text-sm text-zinc-400">
            {checked} de {total} verificados
          </span>
        )}
      </div>
      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all" style={{ width: `${Math.min(100, (checked / total) * 100)}%` }} />
        </div>
      )}
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
      {done && bad.length === 0 && <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">Todos os vídeos responderam normalmente. ✅</p>}
      {bad.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-red-300">{bad.length} vídeo(s) com problema:</p>
          <ul className="space-y-2">
            {bad.map((b, i) => (
              <li key={i} className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm">
                <p className="font-medium text-zinc-100">{b.label}</p>
                <p className="text-xs text-red-300">{b.detail}</p>
                <Link href={b.href} className="mt-1 inline-block text-xs text-gold-300 underline">
                  Abrir para corrigir
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
