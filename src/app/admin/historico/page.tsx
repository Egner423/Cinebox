import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first, parsePage } from "@/components/CatalogView";
import { Pager } from "@/components/Pager";
import { formatDateTime } from "@/lib/premium";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Histórico" };
export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;

export default async function HistoryPage({ searchParams }: PageProps<"/admin/historico">) {
  const sp = await searchParams;
  const page = parsePage(first(sp.pagina));
  const sb = await createServerSupabase();
  const from = (page - 1) * PAGE_SIZE;
  const { data, error } = await sb
    .from("admin_log")
    .select("id, created_at, action, target, details")
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE);
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasMore = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <>
      <PageHeader title="Histórico" description="O que foi feito no painel de administração, do mais recente para o mais antigo." />
      {error && <p className="mb-4 text-sm text-red-300">Não foi possível carregar o histórico.</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Card>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="font-semibold text-white">{r.action}</p>
                <p className="text-xs text-zinc-500">{formatDateTime(r.created_at)}</p>
              </div>
              {r.target && <p className="mt-1 break-words text-sm text-zinc-300">{r.target}</p>}
              {r.details && <p className="mt-0.5 break-words text-xs text-zinc-500">{r.details}</p>}
            </Card>
          </li>
        ))}
        {rows.length === 0 && !error && (
          <p className="text-sm text-zinc-500">Nenhuma ação registrada ainda. As próximas ações do painel aparecem aqui.</p>
        )}
      </ul>
      <Pager basePath="/admin/historico" params={{}} page={page} hasMore={hasMore} pageSize={PAGE_SIZE} />
    </>
  );
}
