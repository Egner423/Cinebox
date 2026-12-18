"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Atualiza a página (dados do servidor) a cada alguns segundos enquanto ela está visível. */
export function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);
  return null;
}
