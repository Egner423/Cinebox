import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/admin/ui";
import { Avatar } from "@/components/Avatar";
import { DrawWheel, type Candidate } from "@/components/admin/DrawWheel";
import { first } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Sorteio mensal" };

const TZ = "America/Sao_Paulo";

function ym(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(d); // 2026-12
  return p.slice(0, 7);
}
function addMonths(m: string, delta: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function label(m: string) {
  const [y, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

export default async function SorteioPage(props: PageProps<"/admin/sorteio">) {
  const sp = await props.searchParams;
  const cur = ym(new Date());
  const asked = first(sp.mes);
  const month = asked && /^\d{4}-\d{2}$/.test(asked) && asked <= cur ? asked : addMonths(cur, -1);
  const sb = await createServerSupabase();
  const { data, error } = await sb.rpc("admin_draw_candidates", { p_month: `${month}-01` });
  const d = (data ?? null) as null | {
    days_in_month: number;
    drawn: { winner_name: string; days_used: number; prize_days: number; participants: Candidate[] } | null;
    candidates: Candidate[];
  };
  const list: Candidate[] = d?.drawn?.participants?.length ? d.drawn.participants : (d?.candidates ?? []);

  return (
    <>
      <PageHeader
        title="Sorteio mensal"
        description="Roleta com os 10 que mais usaram o app no mês (só quem participa do ranking). Quem usou todos os dias fica no topo."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {[addMonths(cur, -1), cur].map((m) => (
          <Link
            key={m}
            href={`/admin/sorteio?mes=${m}`}
            className={`rounded-full border px-4 py-1.5 text-sm capitalize ${m === month ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 text-zinc-400"}`}
          >
            {m === cur ? "Este mês (parcial)" : label(m)}
          </Link>
        ))}
      </div>
      {error || !d ? (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          Não foi possível carregar o sorteio.
        </p>
      ) : (
        <>
          <Card>
            <DrawWheel month={month} candidates={d.candidates} daysInMonth={d.days_in_month} drawn={d.drawn} />
          </Card>
          <h2 className="mb-2 mt-6 text-sm font-semibold capitalize text-zinc-400">Os 10 do topo — {label(month)}</h2>
          {list.length === 0 ? (
            <p className="text-sm text-zinc-500">Ninguém ainda.</p>
          ) : (
            <ol className="space-y-2">
              {list.map((c, i) => (
                <li key={`${c.name}-${i}`} className="flex items-center gap-3 rounded-xl border border-white/10 bg-ink-900 p-3">
                  <span className="w-6 text-center font-display text-gold-300">{i + 1}</span>
                  <Avatar avatar={c.avatar} name={c.name} className="h-9 w-9 text-sm" iconSize={18} allowPhoto={false} />
                  <span className="min-w-0 flex-1 truncate text-sm text-white">{c.name}</span>
                  <span className="text-xs text-zinc-400">
                    {c.days}/{d.days_in_month} dias · {c.points} pts
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </>
  );
}
