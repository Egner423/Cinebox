"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { autoFillIntros } from "@/app/admin/actions";
import { btnGhost } from "@/components/admin/ui";

/** Procura as aberturas no TheIntroDB. Roda sozinho ao abrir a página (para episódios ainda não consultados). */
export function AutoIntroButton({ titleId, pending }: { titleId: string; pending: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ran = useRef(false);

  async function run(force: boolean) {
    setBusy(true);
    setMsg("");
    const r = await autoFillIntros(titleId, force);
    setBusy(false);
    if (!r.ok) setMsg(r.error);
    else if (r.noId) setMsg("Esta série ainda não tem ID do TMDB. Use \"Buscar episódios no TMDB\" primeiro.");
    else {
      setMsg(
        r.checked === 0
          ? "Nada novo para consultar."
          : `Consultados ${r.checked} episódios: ${r.found} com abertura, ${r.none} sem dado no serviço${r.errors ? `, ${r.errors} com erro de conexão (toque de novo para tentar)` : ""}. ${r.tvdb ? "" : "Não achei o ID do TVDB desta série (usei o do TMDB, que é mais lento). "}O resto fica para marcar à mão.`,
      );
      if (r.found > 0) router.refresh();
    }
  }

  useEffect(() => {
    if (!pending || ran.current) return;
    ran.current = true;
    const t = window.setTimeout(() => void run(false), 500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <div className="mb-4 rounded-xl border border-white/10 bg-ink-900 p-3 text-sm">
      <p className="text-zinc-400">Abertura automática: busca no TheIntroDB (banco comunitário). Marcações feitas por você nunca são trocadas.</p>
      <button type="button" disabled={busy} onClick={() => void run(true)} className={`${btnGhost} mt-2`}>
        {busy ? "Buscando…" : "Buscar aberturas automáticas"}
      </button>
      {msg && <p className="mt-2 text-xs text-gold-300">{msg}</p>}
    </div>
  );
}
