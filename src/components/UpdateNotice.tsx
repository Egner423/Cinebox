"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Sparkles } from "lucide-react";

/**
 * Endereço de download aberto no navegador do celular (e não dentro do app): o app só abre fora dele
 * endereços de OUTRO domínio. Por isso o APK é chamado pelo domínio antigo, que continua apontando para o mesmo site.
 */
const APK_EXTERNAL = "https://cinebox-egne1.vercel.app/CINEBOX.apk";

/** No app instalado: se existe um APK mais novo que o do aparelho, mostra uma janela para instalar a nova versão. */
export function UpdateNotice() {
  const [latest, setLatest] = useState<number | null>(null);

  useEffect(() => {
    const m = navigator.userAgent.match(/CineboxApp\/(\d+)/);
    if (!m) return;
    const mine = Number(m[1]);
    let off = false;
    const check = async () => {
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
    };
    void check();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!latest) return null;
  const dismiss = () => {
    try {
      sessionStorage.setItem("cinebox:upd-dismissed", String(latest));
    } catch {
      /* ignora */
    }
    setLatest(null);
  };
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="upd-title" className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-6">
      <div className="w-full max-w-sm rounded-3xl border border-gold-500/40 bg-ink-900 p-6 text-center shadow-2xl">
        <Sparkles className="mx-auto text-gold-300" size={40} />
        <h2 id="upd-title" className="mt-3 font-display text-2xl text-white">
          Nova versão disponível
        </h2>
        <p className="mt-2 text-sm text-zinc-300">Atualize o CINEBOX (v{latest}) para ter as novidades e correções. Seu login e seus dados continuam.</p>
        <a
          href={APK_EXTERNAL}
          onClick={() => window.setTimeout(dismiss, 1500)}
          className="mt-5 flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-6 py-3.5 text-base font-bold text-black active:scale-95"
        >
          <Download size={18} /> Instalar nova versão
        </a>
        <ol className="mt-4 space-y-1 text-left text-xs text-zinc-400">
          <li>1. Toque no botão e deixe o arquivo baixar.</li>
          <li>2. Abra o arquivo baixado e toque em <b className="text-zinc-200">Instalar</b> (ou <b className="text-zinc-200">Atualizar</b>).</li>
          <li>3. Se o celular pedir, permita instalar de fonte desconhecida.</li>
        </ol>
        <Link href="/baixar" onClick={dismiss} className="mt-3 block text-xs text-gold-400 underline">
          Não abriu? Veja outras formas de baixar
        </Link>
        <button type="button" onClick={dismiss} className="mt-4 text-sm text-zinc-500 hover:text-zinc-300">
          Agora não
        </button>
      </div>
    </div>
  );
}
