"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { deviceName, getDeviceKey } from "@/lib/device";

/**
 * Registra este aparelho na conta (limite de 2). Se a conta já tem 2 outros aparelhos,
 * leva para a tela "Meus aparelhos", onde a pessoa escolhe qual remover.
 */
export function DeviceGate() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (/^\/(aparelhos|entrar|cadastro|auth)/.test(pathname)) return;
    const sb = getBrowserClient();
    let cancelled = false;

    const check = async () => {
      const { data } = await sb.auth.getSession();
      if (!data.session || cancelled) return;
      const key = getDeviceKey();
      const { data: res, error } = await sb.rpc("register_device", { p_device_key: key, p_name: deviceName() });
      if (cancelled || error || !res) return; // se falhar, não atrapalha ninguém
      if (res.ok === false && res.reason === "limit") {
        router.push(`/aparelhos?limite=1&next=${encodeURIComponent(pathname)}`);
      }
    };

    const first = window.setTimeout(() => void check(), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    const every = window.setInterval(() => void check(), 10 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname, router]);

  return null;
}
