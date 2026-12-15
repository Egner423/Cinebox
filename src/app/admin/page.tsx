import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { Card, PageHeader, btnGhost } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Painel" };

function Stat({ label, value, href, tone }: { label: string; value: number | string; href?: string; tone?: "gold" | "amber" }) {
  const body = (
    <div className="rounded-2xl border border-white/10 bg-ink-900 p-4 transition hover:border-gold-500/40">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-1 font-display text-3xl ${tone === "amber" ? "text-amber-300" : tone === "gold" ? "gold-text" : "text-white"}`}>
        {value}
      </p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function AdminDashboard() {
  const sb = await createServerSupabase();
  const [{ data: stats, error }, movies, series, cats, { data: problems }] = await Promise.all([
    sb.rpc("admin_stats"),
    sb.from("titles").select("id", { count: "exact", head: true }).eq("kind", "movie"),
    sb.from("titles").select("id", { count: "exact", head: true }).eq("kind", "series"),
    sb.from("categories").select("id", { count: "exact", head: true }),
    sb.rpc("admin_problem_summary"),
  ]);

  return (
    <>
      <PageHeader
        title="Painel"
        description="Visão geral do CINEBOX."
        actions={
          <Link href="/admin/titulos/novo" className={btnGhost}>
            + Novo título
          </Link>
        }
      />
      {problems && problems.videos > 0 && (
        <Link
          href="/admin/problemas"
          className="mb-4 block rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200 transition hover:bg-red-500/15"
        >
          ⚠ {problems.videos} vídeo(s) com problema reportado
          {problems.critical > 0 ? ` — ${problems.critical} com 3 ou mais pessoas reclamando` : ""}. Toque para ver.
        </Link>
      )}
      {error || !stats ? (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          Não foi possível carregar as estatísticas.
        </p>
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-400">Usuários</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Total de usuários" value={stats.users_total} href="/admin/usuarios" />
              <Stat label="Free" value={stats.users_free} />
              <Stat label="Premium ativos" value={stats.users_premium} tone="gold" />
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-400">Pagamentos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label="Pendentes" value={stats.payments_pending} href="/admin/pagamentos" tone="amber" />
              <Stat label="Aprovados" value={stats.payments_approved} />
              <Stat label="Recusados" value={stats.payments_rejected} />
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-400">Anúncios</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Cadastrados" value={stats.ads_total} href="/admin/anuncios" />
              <Stat label="Ativos" value={stats.ads_active} />
              <Stat label="Exibições iniciadas" value={stats.ad_plays} />
              <Stat label="Concluídas" value={stats.ad_completions} />
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-400">Catálogo</h2>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Filmes" value={movies.count ?? 0} href="/admin/titulos" />
              <Stat label="Séries" value={series.count ?? 0} href="/admin/titulos" />
              <Stat label="Categorias" value={cats.count ?? 0} href="/admin/categorias" />
            </div>
          </div>
        </div>
      )}
      <Card className="mt-8 text-sm text-zinc-400">
        Tudo o que você cadastra aqui fica salvo na nuvem (Supabase) e aparece para todos os usuários em até 5 minutos
        (ou na hora, ao salvar).
      </Card>
    </>
  );
}
