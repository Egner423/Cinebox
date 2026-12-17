"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { isTvMode } from "@/lib/tv";
import { tvLoginCall } from "@/lib/tvLogin";

type Created = { code: string; secret: string; expires_at: string };
type Poll = { status: "pending" | "approved" | "expired" | "error"; token_hash?: string };

/**
 * Só aparece na TV: mostra um código para digitar no celular (já logado), sem digitar senha com o controle.
 */
export function TvCodeLogin({ next, siteHost }: { next: string; siteHost: string }) {
  const [tv, setTv] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const busy = useRef(false);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setCreated(null);
    try {
      const r = await tvLoginCall<Created & { error?: string }>({ action: "create" });
      if (r.status === 200 && r.data.code) setCreated(r.data);
      else setError(r.status === 429 ? "Muitas tentativas. Espere um minuto." : "Não foi possível gerar o código. Tente de novo.");
    } catch {
      setError("Sem conexão. Verifique a internet da TV.");
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (isTvMode()) {
        setTv(true);
        void start();
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [start]);

  // Pergunta de 3 em 3 segundos se o celular já liberou.
  useEffect(() => {
    if (!created) return;
    let stop = false;
    const id = window.setInterval(async () => {
      try {
        const r = await tvLoginCall<Poll>({ action: "poll", code: created.code, secret: created.secret });
        if (stop) return;
        if (r.data.status === "approved" && r.data.token_hash) {
          stop = true;
          window.clearInterval(id);
          setFinishing(true);
          const { error: err } = await getBrowserClient().auth.verifyOtp({ token_hash: r.data.token_hash, type: "magiclink" });
          if (err) {
            setFinishing(false);
            setError("Não foi possível entrar. Gere um código novo.");
            setCreated(null);
            return;
          }
          window.location.assign(next);
        } else if (r.data.status === "expired" || r.data.status === "error") {
          stop = true;
          window.clearInterval(id);
          setCreated(null);
          void start();
        }
      } catch {
        /* sem internet por um instante: tenta de novo no próximo ciclo */
      }
    }, 3000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [created, next, start]);

  if (!tv) return null;

  return (
    <div className="mb-6 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-5 text-center">
      <p className="flex items-center justify-center gap-2 text-sm font-semibold text-gold-300">
        <Smartphone size={16} /> Entrar com o celular
      </p>
      <ol className="mt-3 space-y-1 text-left text-sm text-zinc-300">
        <li>1. No celular, entre na sua conta e abra:</li>
        <li className="pl-4 font-semibold text-white">{siteHost}/tv</li>
        <li>2. Digite este código:</li>
      </ol>
      <div className="mt-3 min-h-[3.5rem]" aria-live="polite">
        {finishing ? (
          <p className="flex items-center justify-center gap-2 text-gold-300">
            <Loader2 size={18} className="animate-spin" /> Entrando…
          </p>
        ) : created ? (
          <p className="font-mono text-4xl font-bold tracking-[0.3em] text-white">{created.code}</p>
        ) : error ? (
          <button type="button" onClick={() => void start()} className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2 text-sm font-semibold text-black">
            Gerar código de novo
          </button>
        ) : (
          <Loader2 size={20} className="mx-auto animate-spin text-zinc-500" />
        )}
      </div>
      {error && created === null && !finishing && <p className="mt-2 text-xs text-red-300">{error}</p>}
      <p className="mt-2 text-xs text-zinc-500">O código vale por 10 minutos. Ou, se preferir, entre com e-mail e senha abaixo.</p>
    </div>
  );
}
