import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first, parsePage } from "@/components/CatalogView";
import { Pager } from "@/components/Pager";
import { PAYMENT_STATUS, formatBRL, formatDateTime } from "@/lib/premium";
import { Card, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { reviewPayment } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Pagamentos" };
const PAGE_SIZE = 20;
const FILTERS = [
  { v: "pending", l: "Pendentes" },
  { v: "approved", l: "Aprovados" },
  { v: "rejected", l: "Recusados" },
  { v: "all", l: "Todos" },
];

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/pagamentos">) {
  const sp = await searchParams;
  const page = parsePage(sp.pagina);
  const status = FILTERS.some((f) => f.v === first(sp.status)) ? (first(sp.status) as string) : "pending";
  const sb = await createServerSupabase();

  let query = sb
    .from("payments")
    .select("id, user_id, plan_days, amount_cents, status, receipt_path, user_note, reject_reason, created_at, reviewed_at")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (status !== "all") query = query.eq("status", status as "pending" | "approved" | "rejected");
  const { data, error } = await query;
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasMore = (data?.length ?? 0) > PAGE_SIZE;

  // Nome dos usuários e links temporários (10 min) para os comprovantes privados.
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: users } = userIds.length
    ? await sb.from("profiles").select("id, display_name, username").in("id", userIds)
    : { data: [] };
  const names = new Map((users ?? []).map((u) => [u.id, u.display_name || u.username || "Usuário"]));
  const { data: signed } = rows.length
    ? await sb.storage.from("receipts").createSignedUrls(rows.map((r) => r.receipt_path).filter((x) => !x.startsWith("mercadopago:")), 600)
    : { data: [] };
  const receipt = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return (
    <>
      <PageHeader title="Pagamentos" description="Aprove só depois de conferir o comprovante. O Premium só é ativado na aprovação." />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar os pagamentos." : null)} />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <a
            key={f.v}
            href={`/admin/pagamentos?status=${f.v}`}
            className={`rounded-full border px-4 py-1.5 text-sm ${status === f.v ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 bg-white/5 text-zinc-300"}`}
          >
            {f.l}
          </a>
        ))}
      </div>
      <ul className="space-y-3">
        {rows.map((p) => {
          const st = PAYMENT_STATUS[p.status];
          const url = receipt.get(p.receipt_path);
          return (
            <li key={p.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{names.get(p.user_id) ?? "Usuário"}</p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.label}</span>
                </div>
                <p className="mt-2 text-sm text-zinc-300">
                  {p.plan_days} dias · <b className="text-gold-300">{formatBRL(p.amount_cents)}</b>
                </p>
                <p className="text-xs text-zinc-500">
                  Pedido: {formatDateTime(p.created_at)}
                  {p.reviewed_at ? ` · Analisado: ${formatDateTime(p.reviewed_at)}` : ""}
                </p>
                {p.user_note && <p className="mt-2 rounded-lg bg-white/5 p-2 text-sm text-zinc-300">“{p.user_note}”</p>}
                {p.reject_reason && <p className="mt-2 text-sm text-red-300">Motivo da recusa: {p.reject_reason}</p>}
                {p.receipt_path.startsWith("mercadopago:") ? (
                  <p className="mt-2 text-xs text-emerald-300">Pix automático (Mercado Pago), confirmado pelo sistema.</p>
                ) : url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className={btnGhost + " mt-3"}>
                    Ver comprovante
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-red-300">Comprovante indisponível.</p>
                )}
                {p.status === "pending" && (
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                    <form action={reviewPayment} className="space-y-2">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="reason" maxLength={300} placeholder="Motivo (só se for recusar)" className={inputCls} aria-label="Motivo da recusa" />
                      <div className="flex gap-2">
                        <ConfirmButton message="Aprovar? O Premium será ativado agora." name="decision" value="approve" className={btnGold}>
                          Aprovar
                        </ConfirmButton>
                        <button name="decision" value="reject" className={btnDanger}>
                          Recusar
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
        {rows.length === 0 && !error && <p className="text-sm text-zinc-500">Nada por aqui.</p>}
      </ul>
      <Pager basePath="/admin/pagamentos" params={{ status }} page={page} hasMore={hasMore} pageSize={PAGE_SIZE} />
    </>
  );
}
