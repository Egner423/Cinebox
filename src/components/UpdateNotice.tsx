"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, X } from "lucide-react";

/** No app instalado: se existe um APK mais novo que o do aparelho, mostra um aviso com o link de download. */
export function UpdateNotice() {
  const [latest, setLatest] = useState<number | null>(null);

  useEffect(() => {
    const m = navigator.userAgent.match(/CineboxApp\/(\d+)/);
    if (!m) return;
    const mine = Number(m[1]);
    let off = false;
    void (async () => {
      try {
        const res = await fetch("/apk-version.json", { cache: "no-store" });
        if (!res.ok) return;
        const j = (await res.json()) as { build?: number };
        const build = Number(j.build);
        if (!Number.isFinite(build) || build <= mine || off) return;
        let dismissed = 0;
        try {
          dismissed = Number(sessionStorage.getItem("cinebox:upd-dismissed") ?? 0);
        } catch {
          /* ignora */
        }
        if (dismissed >= build) return;
        setLatest(build);
      } catch {
        /* sem internet: sem aviso */
      }
    })();
    return () => {
      off = true;
    };
  }, []);

  if (!latest) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-[60] flex items-center gap-3 rounded-2xl border border-gold-500/40 bg-ink-900/95 p-3 shadow-2xl backdrop-blur md:bottom-4 md:left-auto md:max-w-sm">
      <Download size={20} className="shrink-0 text-gold-300" />
      <p className="flex-1 text-sm text-zinc-200">Há uma versão nova do app (v{latest}).</p>
      <Link href="/baixar" className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-4 py-2 text-xs font-semibold text-black active:scale-95">
        Baixar
      </Link>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => {
          try {
            sessionStorage.setItem("cinebox:upd-dismissed", String(latest));
          } catch {
            /* ignora */
          }
          setLatest(null);
        }}
        className="p-1 text-zinc-500"
      >
        <X size={16} />
      </button>
    </div>
  );
}
