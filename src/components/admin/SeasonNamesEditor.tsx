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
    // O trecho apagado vira um "molde": números viram "qualquer número" (S06E01 serve para S06E02 etc.).
    const text = before.slice(r.start, r.end);
    const literal = text.replace(/\d+/g, "").length;
    const pattern = text
      .split(/(\d+)/)
      .map((part, k) => (k % 2 === 1 ? "\\d+" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      .join("");
    let touched = 0;
    const next = names.map((x, k) => {
      if (k === i) return value;
      let best: { index: number; len: number } | null = null;
      for (const m of x.matchAll(new RegExp(pattern, "g"))) {
        const d = Math.abs(m.index - r.start);
        // trechos curtos (quase só números) só valem perto da mesma posição, para não apagar o lugar errado
        if (literal < 4 && d > 3) continue;
        if (!best || d < Math.abs(best.index - r.start)) best = { index: m.index, len: m[0].length };
      }
      if (!best) return x;
      touched++;
      return x.slice(0, best.index) + x.slice(best.index + best.len);
    });
    setNames(next);
    const total = names.length - 1;
    setNote(
      touched === 0
        ? "Nenhum outro episódio tinha esse trecho, então só este mudou."
        : `Apagado também em ${touched} de ${total} outro(s) episódio(s)${touched < total ? " (nos demais o trecho é diferente e foi mantido)" : ""}. Confira e salve.`,
    );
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
          Ativado: o trecho que você apagar em um episódio também é apagado dos outros que tiverem o mesmo trecho (números diferentes, como S06E01 e S06E02, contam como iguais).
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
