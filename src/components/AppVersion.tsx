"use client";

import { useEffect, useState } from "react";

/** Mostra "CINEBOX v12" no app instalado (o número vem do build do APK). No navegador comum não mostra nada. */
export function AppVersion() {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => {
      const m = navigator.userAgent.match(/CineboxApp\/(\d+)/);
      setV(m ? m[1] : null);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  if (!v) return null;
  return <p className="mt-6 text-center text-xs text-zinc-600">CINEBOX v{v}</p>;
}
