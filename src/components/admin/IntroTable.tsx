"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveIntros } from "@/app/admin/actions";
import { btnGold, inputCls } from "@/components/admin/ui";

export type IntroEp = { id: string; number: number; name: string; start: number | null; end: number | null };

function fmt(s: number | null) {
  if (s === null) return "";
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
/** Aceita "1:30", "90" ou "1m30". Vazio = sem valor. NaN = inválido. */
function parse(v: string): number | null {
  const t = v.trim().toLowerCase();
  if (!t) return null;
  let m = /^(\d{1,3}):([0-5]?\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,3})m(?:in)?\s*([0-5]?\d)?s?$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  if (/^\d{1,4}$/.test(t)) return Number(t);
  return Number.NaN;
}

/** Tabela para marcar a abertura de todos os episódios de uma temporada, com "copiar para todos". */
export function IntroTable({ titleId, episodes }: { titleId: string; episodes: IntroEp[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(() => episodes.map((e) => ({ id: e.id, start: fmt(e.start), end: fmt(e.end) })));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function set(i: number, patch: Partial<{ start: string; end: string }>) {
    setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  }
  function copyToAll(i: number) {
    const { start, end } = rows[i];
    setRows((r) => r.map((x) => ({ ...x, start, end })));
    setMsg("Copiado para todos os episódios. Confira e toque em Salvar.");
  }
  function clearAll() {
    setRows((r) => r.map((x) => ({ ...x, start: "", end: "" })));
  }

  async function save() {
    const items: { id: string; start: number | null; end: number | null }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const s = parse(rows[i].start);
      const e = parse(rows[i].end);
      if (Number.isNaN(s) || Number.isNaN(e)) return setMsg(`Episódio ${episodes[i].number}: use o formato 1:30.`);
      if ((s === null) !== (e === null)) return setMsg(`Episódio ${episodes[i].number}: preencha o início e o fim (ou deixe os dois vazios).`);
      if (s !== null && e !== null && e <= s) return setMsg(`Episódio ${episodes[i].number}: o fim precisa ser depois do início.`);
      items.push({ id: rows[i].id, start: s, end: e });
    }
    setBusy(true);
    const r = await saveIntros(titleId, items);
    setBusy(false);
    setMsg(r.ok ? `Aberturas salvas (${r.saved} episódio(s) com abertura).` : "Não foi possível salvar.");
    if (r.ok) router.refresh();
  }

  return (
    <div className="space-y-3 border-t border-white/10 p-3">
      <p className="text-xs text-zinc-400">
        Digite o início e o fim da abertura no formato <b>minutos:segundos</b> (ex.: 0:45 e 2:15). Marque 1 episódio e use <b>Copiar para todos</b>; depois ajuste os que forem diferentes.
      </p>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-center text-sm text-gold-300">{episodes[i].number}</span>
            <input value={r.start} onChange={(e) => set(i, { start: e.target.value })} placeholder="início" inputMode="numeric" className={`${inputCls} w-20`} aria-label={`Início do episódio ${episodes[i].number}`} />
            <input value={r.end} onChange={(e) => set(i, { end: e.target.value })} placeholder="fim" inputMode="numeric" className={`${inputCls} w-20`} aria-label={`Fim do episódio ${episodes[i].number}`} />
            <button type="button" onClick={() => copyToAll(i)} disabled={!r.start || !r.end} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300 disabled:opacity-40">
              Copiar para todos
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className={btnGold}>
          {busy ? "Salvando…" : "Salvar aberturas"}
        </button>
        <button type="button" onClick={clearAll} className="text-xs text-zinc-400 underline">
          Limpar tudo
        </button>
      </div>
      {msg && <p className="text-xs text-gold-300">{msg}</p>}
    </div>
  );
}
