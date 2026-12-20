"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Bloqueio por DNS privado (somente no app Android).
 * A confirmação vem do próprio Android (plugin "NetworkInfo"): só bloqueia quando há um servidor
 * de DNS privado escolhido pelo usuário. O modo "Automático" (padrão) não bloqueia.
 * No navegador comum não existe como confirmar isso, então nada é bloqueado ali.
 * Libera sozinho assim que o DNS privado for desativado. Nenhum dado pessoal é coletado.
 */
type CapacitorLike = {
  isNativePlatform?: () => boolean;
  nativePromise?: (plugin: string, method: string, options?: object) => Promise<unknown>;
};

function native(): CapacitorLike | null {
  const c = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  return c?.isNativePlatform?.() && typeof c.nativePromise === "function" ? c : null;
}

export function PrivateDnsGate() {
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stillOn, setStillOn] = useState(false);
  // Conta administrativa fica livre do bloqueio (a confirmação vem do servidor, pela função de perfil).
  const [adminId, setAdminId] = useState<string | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const sb = getBrowserClient();
    let cancelled = false;
    const load = async (userId: string | undefined) => {
      if (!userId) {
        if (!cancelled) {
          setAdminId(null);
          setRoleChecked(true);
        }
        return;
      }
      const { data } = await sb.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (!cancelled) {
        setAdminId(data?.role === "admin" ? userId : null);
        setRoleChecked(true);
      }
    };
    sb.auth.getSession().then(({ data }) => void load(data.session?.user.id));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => {
      window.setTimeout(() => void load(session?.user.id), 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const check = useCallback(async (manual = false) => {
    const c = native();
    if (!c) return;
    if (manual) setBusy(true);
    try {
      const r = (await c.nativePromise!("NetworkInfo", "privateDns", {})) as { known?: boolean; strict?: boolean };
      const strict = Boolean(r?.known && r?.strict);
      setBlocked(strict);
      if (manual) setStillOn(strict);
    } catch {
      // Se não for possível confirmar, não bloqueia ninguém.
      setBlocked(false);
    } finally {
      if (manual) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void check(), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const poll = window.setInterval(() => void check(), 4000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [check]);

  // A tela de entrada fica livre para o administrador conseguir fazer login; o resto do app continua bloqueado.
  const onLoginPage = pathname === "/entrar" || pathname.startsWith("/entrar/");
  if (!blocked || adminId || !roleChecked || onLoginPage) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="dns-title"
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black p-6"
    >
      <div className="w-full max-w-md text-center">
        <ShieldAlert className="mx-auto text-gold-500" size={48} />
        <h1 id="dns-title" className="mt-4 font-display text-2xl text-white">
          Desative o DNS privado para continuar
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          O Android está usando um DNS privado (como AdGuard ou NextDNS). Ele bloqueia os anúncios que mantêm o
          CINEBOX gratuito. Desative-o para liberar o acesso.
        </p>
        <ol className="mx-auto mt-5 max-w-xs space-y-2 text-left text-sm text-zinc-400">
          <li>1. Abra <strong className="text-zinc-200">Configurações</strong> do celular.</li>
          <li>2. Vá em <strong className="text-zinc-200">Rede e internet → DNS privado</strong> (pode estar em Conexão e compartilhamento).</li>
          <li>3. Escolha <strong className="text-zinc-200">Desativado</strong> ou <strong className="text-zinc-200">Automático</strong>.</li>
          <li>4. Volte ao CINEBOX. O acesso é liberado sozinho.</li>
        </ol>
        {stillOn && <p className="mt-4 text-sm text-amber-400">O DNS privado ainda está ativo.</p>}
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void native()?.nativePromise?.("NetworkInfo", "openNetworkSettings", {})}
            className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-6 py-3 text-sm font-semibold text-black"
          >
            Abrir configurações de rede
          </button>
          <button
            type="button"
            onClick={() => void check(true)}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-gold-500/50 px-6 py-3 text-sm text-gold-300 hover:bg-gold-500/10 disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />} Já desativei, verificar de novo
          </button>
        </div>
      </div>
    </div>
  );
}
