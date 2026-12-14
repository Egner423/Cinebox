"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { supabaseKey, supabaseUrl } from "@/lib/env";

type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};
type State = { enabled: boolean; allowed: boolean };

function native(): CapacitorLike | null {
  const c = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  return c?.isNativePlatform?.() && typeof c.nativePromise === "function" ? c : null;
}

/** Cartão do Perfil: liga/desliga o aviso de filmes e séries novos. Só aparece no app Android. */
export function NewTitleNotifications() {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<State>({ enabled: false, allowed: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const call = useCallback(async (method: string, opts: object = {}) => {
    const c = native();
    if (!c) return null;
    return (await c.nativePromise!("NewTitles", method, opts)) as State;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      call("status")
        .then((s) => {
          if (cancelled || !s) return;
          setAvailable(true);
          setState(s);
        })
        .catch(() => {
          /* app antigo, sem o recurso: o cartão fica escondido */
        });
    void load();
    // Volta das configurações do Android: confere a permissão de novo.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [call]);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const s = state.enabled
        ? await call("disable")
        : await call("enable", { url: supabaseUrl(), key: supabaseKey() });
      if (s) setState(s);
    } catch {
      setError("Não foi possível alterar. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (!available) return null;

  return (
    <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
      <h2 className="flex items-center gap-2 font-display text-lg text-white">
        <BellRing size={18} className="text-gold-400" /> Avisar de filmes novos
      </h2>
      <p className="mt-2 text-sm text-zinc-400">
        Receba uma notificação no celular quando um filme ou série novo for publicado. A checagem acontece de tempos
        em tempos e pode demorar alguns minutos.
      </p>
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={state.enabled}
        className={`mt-4 rounded-full px-5 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-60 ${
          state.enabled ? "border border-white/20 text-zinc-200 hover:bg-white/10" : "bg-gradient-to-r from-gold-300 to-gold-600 text-black"
        }`}
      >
        {state.enabled ? "Desativar avisos" : "Ativar avisos"}
      </button>
      {state.enabled && state.allowed && <p className="mt-3 text-sm text-emerald-300">Avisos ativados.</p>}
      {state.enabled && !state.allowed && (
        <p className="mt-3 text-sm text-amber-300">
          As notificações estão bloqueadas no Android. Abra Configurações → Apps → CINEBOX → Notificações e permita.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
    </section>
  );
}
