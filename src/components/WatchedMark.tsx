"use client";

import { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { useWatched } from "@/components/WatchedProvider";
import { cn } from "@/lib/utils";

/** Selo "Visto" sobre o card de um filme. */
export function WatchedBadge({ targetId }: { targetId: string }) {
  const { ids } = useWatched();
  if (!ids.has(targetId)) return null;
  return (
    <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-gold-300 backdrop-blur">
      <Check size={11} strokeWidth={3} /> Visto
    </span>
  );
}

/** Selo "Visto" pequeno, para listas (episódios). */
export function WatchedTag({ targetId }: { targetId: string }) {
  const { ids } = useWatched();
  if (!ids.has(targetId)) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-500/40 px-2 py-0.5 text-[10px] font-semibold text-gold-300">
      <Check size={10} strokeWidth={3} /> Visto
    </span>
  );
}

/** Botão para marcar/desmarcar como visto (some para quem não está logado). */
export function WatchedToggle({ titleId, episodeId = null, compact = false }: { titleId: string; episodeId?: string | null; compact?: boolean }) {
  const { ids, loggedIn, toggle } = useWatched();
  const [busy, setBusy] = useState(false);
  if (!loggedIn) return null;
  const on = ids.has(episodeId ?? titleId);
  const label = on ? "Desmarcar como visto" : "Marcar como visto";
  const Icon = on ? EyeOff : Eye;

  async function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    await toggle(titleId, episodeId, !on);
    setBusy(false);
  }

  return (
    <button
      type="button"
      onClick={click}
      disabled={busy}
      aria-label={label}
      title={label}
      className={cn(
        "flex items-center gap-2 rounded-full border transition active:scale-95 disabled:opacity-60",
        compact ? "h-9 w-9 justify-center border-white/10 text-zinc-400 hover:text-gold-300" : "border-white/15 bg-white/5 px-5 py-3 text-sm text-zinc-200 hover:border-gold-500/60",
        on && "text-gold-300",
      )}
    >
      <Icon size={compact ? 16 : 18} />
      {!compact && (on ? "Visto" : "Marcar como visto")}
    </button>
  );
}
