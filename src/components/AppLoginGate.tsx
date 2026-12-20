"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";

// Telas que podem abrir sem estar logado (entrar, cadastro, senha, termos e instalação).
const OPEN = ["/entrar", "/cadastro", "/esqueci-senha", "/redefinir-senha", "/termos", "/privacidade", "/tv", "/baixar", "/auth"];

/** No app (celular e TV), quem não está logado cai sempre na tela de entrar. No site comum nada muda. */
export function AppLoginGate() {
  const pathname = usePathname();
  useEffect(() => {
    if (!/CineboxApp\//.test(navigator.userAgent)) return;
    if (OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
    let stop = false;
    void (async () => {
      try {
        const { data, error } = await getBrowserClient().auth.getSession();
        if (stop || error) return;
        if (!data.session) {
          const next = pathname === "/" ? "/" : pathname + window.location.search;
          window.location.replace(`/entrar?next=${encodeURIComponent(next)}`);
        }
      } catch {
        /* sem conexão: não manda para o login à toa */
      }
    })();
    return () => {
      stop = true;
    };
  }, [pathname]);
  return null;
}
