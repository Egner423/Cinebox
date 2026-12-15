import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/premium";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Ganhos" };
export const dynamic = "force-dynamic";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const monthLabel = (m: string) => {
  const [y, mm] = m.split("-");
  return `${MONTHS[Number(mm) - 1] ?? mm}/${y}`;
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: "gold" | "amber" }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900 p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-1 font-display text-2xl sm:text-3xl ${tone === "gold" ? "gold-text" : tone === "amber" ? "text-amber-300" : "text-white"}`}>
        {value}
      </p>
    </div>
  );
}

export default async function EarningsPage() {
  const sb = await createServerSupabase();
  const { data: e, error } = await sb.rpc("admin_earnings");

  if (error || !e) {
    return (
      <>
        <PageHeader title="Ganhos" />
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          Não foi possível carregar os ganhos.
        </p>
      </>
    );
  }

  const maxMonth = Math.max(1, ...e.by_month.map((m) => m.cents));

  return (
    <>
      <PageHeader
        title="Ganhos"
        description="Soma dos pagamentos Pix aprovados por você. Cada valor conta no dia em que o pagamento foi aprovado."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Hoje" value={formatBRL(e.today_cents)} />
        <Stat label="Últimos 7 dias" value={formatBRL(e.last7_cents)} />
        <Stat label="Este mês" value={formatBRL(e.month_cents)} tone="gold" />
        <Stat label="Total" value={formatBRL(e.total_cents)} />
      </div>
      <p className="mt-3 text-sm text-zinc-400">
        {e.approved_count} pagamento(s) aprovado(s) no total.{" "}
        {e.pending_count > 0 ? (
          <>
            <Link href="/admin/pagamentos" className="text-amber-300 hover:underline">
              {e.pending_count} aguardando análise ({formatBRL(e.pending_cents)})
            </Link>{" "}
            — ainda não entram na soma.
          </>
        ) : (
          "Nenhum pagamento aguardando análise."
        )}
      </p>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-zinc-400">Por mês</h2>
      {e.by_month.length === 0 ? (
        <p className="text-sm text-zinc-500">Ainda não há pagamentos aprovados.</p>
      ) : (
        <Card>
          <ul className="space-y-3">
            {e.by_month.map((m) => (
              <li key={m.month}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-zinc-300">{monthLabel(m.month)}</span>
                  <span className="text-white">
                    {formatBRL(m.cents)} <span className="text-xs text-zinc-500">· {m.count} pgto.</span>
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600"
                    style={{ width: `${Math.max(2, (m.cents / maxMonth) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <h2 className="mb-2 mt-8 text-sm font-semibold text-zinc-400">Por plano</h2>
      {e.by_plan.length === 0 ? (
        <p className="text-sm text-zinc-500">Sem dados ainda.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3">
          {e.by_plan.map((p) => (
            <li key={p.plan}>
              <Card>
                <p className="text-sm text-zinc-400">Plano de {p.days} dias</p>
                <p className="mt-1 font-display text-xl text-white">{formatBRL(p.cents)}</p>
                <p className="text-xs text-zinc-500">{p.count} venda(s)</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
