"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { runMonthlyDraw } from "@/app/admin/sorteio/actions";

export type Candidate = { name: string; avatar: string | null; days: number; points: number };

const COLORS = ["#1b1608", "#3a2c08", "#2a200a", "#4b380c", "#1f1909", "#3f3009", "#2e2409", "#523d0d", "#241b08", "#44340a"];
const R = 140;
const C = 150;

function polar(deg: number, r: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
}

function Wheel({ names, rotation, spinning }: { names: string[]; rotation: number; spinning: boolean }) {
  const n = Math.max(names.length, 1);
  const step = 360 / n;
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <div className="absolute left-1/2 top-[-6px] z-10 -translate-x-1/2 text-3xl text-gold-300 drop-shadow">▼</div>
      <svg
        viewBox="0 0 300 300"
        className="w-full rounded-full border-4 border-gold-500 shadow-[0_0_40px_-8px_rgba(212,169,58,0.6)]"
        style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? "transform 6s cubic-bezier(0.12, 0.7, 0.1, 1)" : "none" }}
        role="img"
        aria-label="Roleta do sorteio"
      >
        {names.length === 1 ? (
          <circle cx={C} cy={C} r={R} fill={COLORS[0]} />
        ) : (
          names.map((_, i) => {
            const [x1, y1] = polar(i * step, R);
            const [x2, y2] = polar((i + 1) * step, R);
            return <path key={i} d={`M${C} ${C} L${x1} ${y1} A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x2} ${y2} Z`} fill={COLORS[i % COLORS.length]} stroke="#c9a227" strokeWidth="1" />;
          })
        )}
        {names.map((name, i) => {
          const mid = i * step + step / 2;
          const label = name.length > 12 ? `${name.slice(0, 11)}…` : name;
          return (
            <text key={i} transform={`rotate(${mid - 90} ${C} ${C})`} x={C + 28} y={C + 4} fill="#f5e3a1" fontSize={n > 6 ? 12 : 14} fontWeight="600">
              {label}
            </text>
          );
        })}
        <circle cx={C} cy={C} r="16" fill="#050505" stroke="#c9a227" strokeWidth="3" />
      </svg>
    </div>
  );
}

export function DrawWheel({
  month,
  candidates,
  daysInMonth,
  drawn,
}: {
  month: string;
  candidates: Candidate[];
  daysInMonth: number;
  drawn: { winner_name: string; days_used: number; prize_days: number } | null;
}) {
  const router = useRouter();
  const [prize, setPrize] = useState(7);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [winner, setWinner] = useState<Candidate | null>(null);
  const [shown, setShown] = useState<Candidate[]>(candidates);
  const timer = useRef<number | null>(null);

  async function spin() {
    setError("");
    if (!window.confirm(`Sortear ${prize} dia(s) de Premium entre os ${candidates.length} do topo? Isso não pode ser desfeito.`)) return;
    setBusy(true);
    const r = await runMonthlyDraw(month, prize);
    if (!r.ok) {
      setError(r.error);
      setBusy(false);
      return;
    }
    const n = r.candidates.length;
    const step = 360 / n;
    const jitter = (Math.random() - 0.5) * step * 0.6;
    setShown(r.candidates);
    setRotation(0);
    setSpinning(false);
    // Dois passos para a animação partir do zero e parar com o ganhador sob a seta.
    window.setTimeout(() => {
      setSpinning(true);
      setRotation(360 * 6 - (r.winnerIndex * step + step / 2) + jitter);
    }, 50);
    timer.current = window.setTimeout(() => {
      setWinner(r.candidates[r.winnerIndex]);
      setBusy(false);
      router.refresh();
    }, 6300);
  }

  const names = shown.map((c) => c.name);
  return (
    <div>
      {candidates.length === 0 && !drawn ? (
        <p className="rounded-xl border border-white/10 bg-ink-900 p-4 text-sm text-zinc-400">
          Ninguém para sortear neste mês: só entram quem participa do ranking e assistiu pelo menos 1 dia.
        </p>
      ) : (
        <Wheel names={drawn ? drawn_names(drawn, shown) : names} rotation={rotation} spinning={spinning} />
      )}

      {winner && (
        <p className="mt-5 rounded-2xl border border-gold-500/50 bg-gold-500/10 p-4 text-center font-display text-xl text-gold-200">
          🎉 {winner.name} ganhou {prize} dia(s) de Premium!
        </p>
      )}
      {drawn && !winner && (
        <p className="mt-5 rounded-2xl border border-gold-500/40 bg-gold-500/10 p-4 text-center text-sm text-gold-200">
          Este mês já foi sorteado: <b>{drawn.winner_name}</b> ganhou {drawn.prize_days} dia(s) de Premium ({drawn.days_used} dias de uso).
        </p>
      )}

      {!drawn && candidates.length > 0 && (
        <div className="mt-5 flex flex-wrap items-end justify-center gap-3">
          <label className="text-sm text-zinc-400">
            Prêmio (dias de Premium)
            <input
              type="number"
              min={1}
              max={90}
              value={prize}
              disabled={busy}
              onChange={(e) => setPrize(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
              className="mt-1 block w-28 rounded-lg border border-white/10 bg-ink-900 px-3 py-2 text-white"
            />
          </label>
          <button
            type="button"
            onClick={spin}
            disabled={busy}
            className="flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-8 py-3 text-sm font-bold text-black disabled:opacity-60 active:scale-95"
          >
            {busy && <Loader2 size={16} className="animate-spin" />} Girar a roleta
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-center text-sm text-red-300">{error}</p>}
      <p className="mt-4 text-center text-xs text-zinc-500">Mês com {daysInMonth} dias. Quem usou o app todos os dias aparece primeiro.</p>
    </div>
  );
}

function drawn_names(drawn: { winner_name: string }, shown: Candidate[]) {
  return shown.length > 0 ? shown.map((c) => c.name) : [drawn.winner_name];
}
