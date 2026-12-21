"use client";

import { useState } from "react";
import { btnGold, inputCls } from "@/components/admin/ui";

type Ep = { id: string; number: number; name: string };

/** Descobre o que foi apagado (só apagar, sem digitar nada novo). */
function removedRange(before: string, after: string) {
  if (after.length >= before.length) return null;
  let p = 0;
  while (p < after.length && before[p] === after[p]) p++;
  let s = 0;
  while (s < after.length - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  const end = before.length - s;
  if (before.slice(0, p) + before.slice(end) !== after) return null; // houve texto novo junto: não é só apagar
  return { start: p, end, fromEnd: s };
}

/** Editor dos nomes da temporada e dos episódios, com "apagar em conjunto" (pela posição das letras). */
export function SeasonNamesEditor({
  action,
  titleId,
  seasonId,
  seasonName,
  seasonNumber,
  episodes,
}: {
  action: (fd: FormData) => Promise<void>;
  titleId: string;
  seasonId: string;
  seasonName: string;
  seasonNumber: number;
  episodes: Ep[];
}) {
  const [names, setNames] = useState(() => episodes.map((e) => e.name));
  const [together, setTogether] = useState(false);
  const [note, setNote] = useState("");

  function change(i: number, value: string) {
    const before = names[i];
    const r = together ? removedRange(before, value) : null;
    if (!r) {
      setNames((n) => n.map((x, k) => (k === i ? value : x)));
      return;
    }
    const len = r.end - r.start;
    // Perto do fim do nome: conta a partir do fim. No começo ou meio: conta a partir do começo.
    const anchorEnd = r.fromEnd < r.start;
    let touched = 0;
    setNames((list) =>
      list.map((x, k) => {
        if (k === i) return value;
        const from = anchorEnd ? Math.max(0, x.length - r.fromEnd - len) : Math.min(r.start, x.length);
        const to = anchorEnd ? Math.max(0, x.length - r.fromEnd) : Math.min(r.start + len, x.length);
        if (to <= from) return x;
        touched++;
        return x.slice(0, from) + x.slice(to);
      }),
    );
    setNote(`Apagado também em ${touched} outro(s) episódio(s). Confira e salve.`);
  }

  const empty = names.filter((n) => !n.trim()).length;
  return (
    <form action={action} className="space-y-3 border-t border-white/10 p-3">
      <input type="hidden" name="title_id" value={titleId} />
      <input type="hidden" name="season_id" value={seasonId} />
      <label className="block text-sm text-zinc-300">
        Nome da temporada (opcional)
        <input name="season_name" defaultValue={seasonName} maxLength={80} placeholder={`Temporada ${seasonNumber}`} className={`${inputCls} mt-1`} />
      </label>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold-500/30 bg-gold-500/5 p-3">
        <button
          type="button"
          role="switch"
          aria-checked={together}
          onClick={() => {
            setTogether((t) => !t);
            setNote("");
          }}
          className={`rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95 ${
            together ? "border-gold-500 bg-gold-500 text-black" : "border-white/20 text-zinc-300"
          }`}
        >
          {together ? "Apagar em conjunto: ATIVADO" : "Apagar em conjunto: desativado"}
        </button>
        <p className="min-w-40 flex-1 text-xs text-zinc-400">
          Ativado: o que você apagar em um episódio some, na mesma posição, de todos os outros da temporada.
        </p>
        <button type="button" onClick={() => { setNames(episodes.map((e) => e.name)); setNote("Nomes restaurados."); }} className="text-xs text-zinc-400 underline">
          Restaurar nomes originais
        </button>
      </div>
      {note && <p className="text-xs text-gold-300">{note}</p>}
      {empty > 0 && <p className="text-xs text-amber-300">{empty} episódio(s) ficaram sem nome: eles não serão alterados ao salvar (o nome é obrigatório).</p>}

      {episodes.map((e, i) => (
        <label key={e.id} className="block text-sm text-zinc-300">
          Episódio {e.number}
          <input name={`ep_${e.id}`} value={names[i]} onChange={(ev) => change(i, ev.target.value)} maxLength={200} className={`${inputCls} mt-1`} />
        </label>
      ))}
      <button className={btnGold}>Salvar todos os nomes</button>
    </form>
  );
}
