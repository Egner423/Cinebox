"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { clearRegistered, deviceName, getDeviceKey, markRegistered, wasRegistered } from "@/lib/device";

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
      const uid = data.session.user.id;
      // Este aparelho já foi aceito e agora não está mais na lista: foi removido -> sai da conta.
      if (wasRegistered(uid)) {
        const { data: still, error: e1 } = await sb.rpc("is_device_registered", { p_device_key: key });
        if (cancelled) return;
        if (!e1 && still === false) {
          clearRegistered();
          await sb.auth.signOut({ scope: "local" });
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/entrar?removido=1");
          return;
        }
      }
      const { data: res, error } = await sb.rpc("register_device", { p_device_key: key, p_name: deviceName() });
      if (cancelled || error || !res) return; // se falhar, não atrapalha ninguém
      if (res.ok) markRegistered(uid);
      if (res.ok === false && res.reason === "limit") {
        router.push(`/aparelhos?limite=1&next=${encodeURIComponent(pathname)}`);
      }
    };

    const first = window.setTimeout(() => void check(), 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    const every = window.setInterval(() => void check(), 60 * 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname, router]);

  return null;
}
