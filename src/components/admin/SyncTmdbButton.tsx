"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { syncSeriesFromTmdb } from "@/app/admin/actions";
import { btnGhost } from "@/components/admin/ui";

export function SyncTmdbButton({ titleId }: { titleId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function run() {
    setMsg(null);
    start(async () => {
      const r = await syncSeriesFromTmdb(titleId);
      if (!r.ok) {
        setMsg({ ok: false, text: r.error });
        return;
      }
      const found = r.seasonsAdded + r.episodesAdded;
      setMsg({
        ok: true,
        text:
          (r.matched ? `Série encontrada no TMDB: ${r.matched}. ` : "") +
          (found === 0
            ? "Nada faltando: a série já está completa."
            : `Adicionado: ${r.seasonsAdded} temporada(s) e ${r.episodesAdded} episódio(s).`),
      });
      router.refresh();
    });
  }

  return (
    <div className="mb-6">
      <button type="button" onClick={run} disabled={pending} className={btnGhost + " disabled:opacity-60"}>
        {pending ? (
          <span className="flex items-center gap-2">
            <Loader2 size={16} className="animate-spin" /> Buscando no TMDB…
          </span>
        ) : (
          "Completar temporadas e episódios com o TMDB"
        )}
      </button>
      <p className="mt-1 text-xs text-zinc-500">Só adiciona o que falta. O que você já criou (nomes, vídeos) não muda.</p>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
