"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Stats = { likes: number; dislikes: number; mine: number | null };

/** Curtir / não curtir. A contagem é buscada na hora (a página do título fica em cache). */
export function ReactionButtons({ titleId, slug }: { titleId: string; slug: string }) {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getBrowserClient()
      .rpc("title_reaction_stats", { p_title_id: titleId })
      .then(({ data }) => {
        if (!cancelled && data) setStats(data);
      });
    return () => {
      cancelled = true;
    };
  }, [titleId]);

  async function react(value: 1 | -1) {
    if (busy) return;
    const sb = getBrowserClient();
    const { data: sess } = await sb.auth.getSession();
    if (!sess.session) {
      router.push(`/entrar?next=${encodeURIComponent(`/titulo/${slug}`)}`);
      return;
    }
    const current = stats ?? { likes: 0, dislikes: 0, mine: null };
    const next = current.mine === value ? 0 : value;
    const optimistic: Stats = {
      likes: current.likes - (current.mine === 1 ? 1 : 0) + (next === 1 ? 1 : 0),
      dislikes: current.dislikes - (current.mine === -1 ? 1 : 0) + (next === -1 ? 1 : 0),
      mine: next === 0 ? null : next,
    };
    setStats(optimistic);
    setBusy(true);
    setError(null);
    const { error: err } = await sb.rpc("set_reaction", { p_title_id: titleId, p_value: next });
    if (err) {
      setStats(current);
      setError("Não foi possível registrar. Tente de novo.");
    }
    setBusy(false);
  }

  const mine = stats?.mine ?? null;
  const btn = "flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm transition active:scale-95 disabled:opacity-60";
  return (
    <div className="flex flex-col items-center gap-1 md:items-start">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void react(1)}
          disabled={busy}
          aria-pressed={mine === 1}
          aria-label="Curtir"
          className={cn(btn, mine === 1 ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/25")}
        >
          <ThumbsUp size={16} fill={mine === 1 ? "currentColor" : "none"} />
          <span className="tabular-nums">{stats?.likes ?? 0}</span>
        </button>
        <button
          type="button"
          onClick={() => void react(-1)}
          disabled={busy}
          aria-pressed={mine === -1}
          aria-label="Não curtir"
          className={cn(btn, mine === -1 ? "border-red-400/60 bg-red-500/10 text-red-300" : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/25")}
        >
          <ThumbsDown size={16} fill={mine === -1 ? "currentColor" : "none"} />
          <span className="tabular-nums">{stats?.dislikes ?? 0}</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
