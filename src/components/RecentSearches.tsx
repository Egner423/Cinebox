"use client";

import { useEffect, useState } from "react";
import { History, X } from "lucide-react";
import { clearSearches, readSearches } from "@/lib/search-history";

/** Buscas recentes (só deste aparelho). `onPick` recebe o termo escolhido. */
export function RecentSearches({ onPick, className }: { onPick: (q: string) => void; className?: string }) {
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => setItems(readSearches()), 0);
    return () => window.clearTimeout(t);
  }, []);

  if (items.length === 0) return null;
  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
          <History size={14} /> Buscas recentes
        </p>
        <button
          type="button"
          onClick={() => {
            clearSearches();
            setItems([]);
          }}
          className="flex items-center gap-1 text-xs text-zinc-500 hover:text-gold-300"
        >
          <X size={12} /> Limpar
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(q)}
              className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-sm text-zinc-300 transition hover:border-gold-500/50 hover:text-white active:scale-95"
            >
              {q}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
