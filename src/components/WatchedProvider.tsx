"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

type Ctx = { ids: Set<string>; loggedIn: boolean; toggle: (titleId: string, episodeId: string | null, value: boolean) => Promise<boolean> };
const WatchedContext = createContext<Ctx>({ ids: new Set(), loggedIn: false, toggle: async () => false });

/** Guarda, uma vez por abertura, o que o usuário já assistiu (filmes e episódios) para mostrar o selo "Visto". */
export function WatchedProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const sb = getBrowserClient();
    let off = false;
    const load = async () => {
      const { data: s } = await sb.auth.getSession();
      if (off) return;
      if (!s.session) {
        setLoggedIn(false);
        setIds(new Set());
        return;
      }
      setLoggedIn(true);
      const { data } = await sb.from("watched").select("target_id").range(0, 4999);
      if (!off && data) setIds(new Set(data.map((r) => r.target_id)));
    };
    const t = window.setTimeout(() => void load(), 0);
    const { data: sub } = sb.auth.onAuthStateChange(() => void load());
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off = true;
      window.clearTimeout(t);
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const toggle = useCallback(async (titleId: string, episodeId: string | null, value: boolean) => {
    const target = episodeId ?? titleId;
    const { error } = await getBrowserClient().rpc("set_watched", { p_title_id: titleId, p_episode_id: episodeId, p_value: value });
    if (error) return false;
    setIds((cur) => {
      const n = new Set(cur);
      if (value) n.add(target);
      else n.delete(target);
      return n;
    });
    return true;
  }, []);

  const value = useMemo(() => ({ ids, loggedIn, toggle }), [ids, loggedIn, toggle]);
  return <WatchedContext.Provider value={value}>{children}</WatchedContext.Provider>;
}

export const useWatched = () => useContext(WatchedContext);
