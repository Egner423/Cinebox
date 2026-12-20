"use client";

import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { isPremiumActive } from "@/lib/premium";
import { offlineAvailable, offlineClearAll, offlineList } from "@/lib/offline";

/** No app: se o Premium acabou, apaga os downloads (a conferência só acontece com internet). */
export function OfflineSync() {
  useEffect(() => {
    const t = window.setTimeout(async () => {
      if (!offlineAvailable() || !navigator.onLine) return;
      try {
        if ((await offlineList()).length === 0) return;
        const sb = getBrowserClient();
        const { data, error } = await sb.auth.getUser();
        if (error || !data.user) return;
        const { data: p, error: pe } = await sb.from("profiles").select("premium_until").eq("id", data.user.id).maybeSingle();
        if (pe) return;
        if (!isPremiumActive(p?.premium_until)) await offlineClearAll();
      } catch {
        /* sem conexão: tenta de novo na próxima abertura */
      }
    }, 3000);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
