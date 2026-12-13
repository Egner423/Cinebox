"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copia texto: usa a área de transferência moderna e, se não houver (http, WebView antigo), o método clássico. */
async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* tenta o método clássico */
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

export function CopyPixButton({ pixKey }: { pixKey: string }) {
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const timer = useRef<number | undefined>(undefined);
  const key = pixKey.trim();

  if (!key) {
    return (
      <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        A chave Pix ainda não foi cadastrada pelo administrador. Volte em breve ou fale com o suporte.
      </p>
    );
  }

  async function onCopy() {
    const ok = await copyText(key);
    setState(ok ? "ok" : "error");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 4000);
  }

  return (
    <div>
      <div className="break-all rounded-xl border border-gold-500/30 bg-black/50 px-4 py-3 font-mono text-sm text-gold-200" data-testid="pix-key">
        {key}
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 py-3.5 text-base font-bold text-black shadow-lg shadow-gold-600/20 transition hover:brightness-110 active:scale-[0.98]"
      >
        {state === "ok" ? <Check size={18} /> : <Copy size={18} />}
        📋 Copiar chave Pix
      </button>
      <p aria-live="polite" className="mt-2 min-h-5 text-center text-sm">
        {state === "ok" && <span className="text-emerald-400">Chave Pix copiada com sucesso!</span>}
        {state === "error" && (
          <span className="text-red-300">Não foi possível copiar automaticamente. Toque e segure na chave acima para copiar.</span>
        )}
      </p>
    </div>
  );
}
