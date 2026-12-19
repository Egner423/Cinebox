import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { first, parsePage } from "@/components/CatalogView";
import { Pager } from "@/components/Pager";
import { daysLeft, formatDate, isPremiumActive } from "@/lib/premium";
import { Badge, Card, Flash, PageHeader, btnDanger, btnGhost, inputCls } from "@/components/admin/ui";
import { adjustPremium, resetUserPassword, setBlocked, suspendUser } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";

export const metadata: Metadata = { title: "Usuários" };
const PAGE_SIZE = 20;

export default async function UsersPage({ searchParams }: PageProps<"/admin/usuarios">) {
  const sp = await searchParams;
  const page = parsePage(sp.pagina);
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  const sb = await createServerSupabase();
  const { data, error } = await sb.rpc("admin_list_users", {
    p_search: q || null,
    p_limit: PAGE_SIZE + 1,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasMore = (data?.length ?? 0) > PAGE_SIZE;

  return (
    <>
      <PageHeader title="Usuários" description="Contas, plano e validade do Premium." />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar os usuários." : null)} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por e-mail, usuário ou nome…" className={inputCls} aria-label="Buscar" />
        <button className={btnGhost}>Buscar</button>
      </form>
      <ul className="space-y-3">
        {rows.map((u) => {
          const premium = isPremiumActive(u.premium_until);
          const isAdmin = u.role === "admin";
          const label = u.display_name || u.username || u.email;
          const suspended = !!u.suspended_until && new Date(u.suspended_until) > new Date();
          return (
            <li key={u.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{u.display_name || u.username || u.email}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {isAdmin ? `Usuário: ${u.username}` : u.email} · desde {formatDate(u.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isAdmin && <Badge tone="gold">Administrador</Badge>}
                    <Badge tone={premium ? "gold" : "gray"}>{premium ? "Premium" : "Free"}</Badge>
                    {u.is_blocked && <Badge tone="red">Bloqueado</Badge>}
                    {!u.is_blocked && suspended && <Badge tone="red">Suspenso até {formatDate(u.suspended_until)}</Badge>}
                  </div>
                </div>
                <p className="mt-2 text-sm text-zinc-400">
                  {premium
                    ? `Premium até ${formatDate(u.premium_until)} (${daysLeft(u.premium_until)} dia(s) restantes)`
                    : u.premium_until
                      ? `Premium expirou em ${formatDate(u.premium_until)}`
                      : "Nunca foi Premium"}
                </p>
                {(u.is_blocked || suspended) && u.block_reason && (
                  <p className="mt-1 text-xs text-red-300">Motivo: {u.block_reason}</p>
                )}
                <div className="mt-3">
                  <Link href={`/admin/usuarios/${u.id}`} className={btnGhost + " inline-block"}>
                    Ver histórico
                  </Link>
                </div>
                {!isAdmin && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <form action={adjustPremium} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="label" value={label} />
                      <input type="hidden" name="q" value={q} />
                      <input name="days" type="number" required placeholder="dias (ex.: 30 ou -7)" aria-label="Dias de Premium" className={inputCls + " !w-44"} />
                      <ConfirmButton message="Ajustar o Premium deste usuário?" className={btnGhost}>
                        Ajustar Premium
                      </ConfirmButton>
                    </form>
                    <form action={resetUserPassword} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="label" value={label} />
                      <input type="hidden" name="q" value={q} />
                      <input name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" placeholder="nova senha (mín. 8)" aria-label="Nova senha do usuário" className={inputCls + " !w-44"} />
                      <ConfirmButton message="Trocar a senha deste usuário? Ele será desconectado dos aparelhos." className={btnGhost}>
                        Trocar senha
                      </ConfirmButton>
                    </form>
                    {!u.is_blocked && (
                      <form action={suspendUser} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="label" value={label} />
                        <input type="hidden" name="q" value={q} />
                        <input name="days" type="number" min={1} max={365} required placeholder="dias" aria-label="Dias de suspensão" className={inputCls + " !w-24"} />
                        <input name="reason" type="text" maxLength={200} placeholder="motivo (opcional)" aria-label="Motivo da suspensão" className={inputCls + " !w-44"} />
                        <ConfirmButton message="Suspender este usuário pelos dias informados? Ele não conseguirá assistir até o fim do prazo." className={btnDanger}>
                          Suspender
                        </ConfirmButton>
                      </form>
                    )}
                    <form action={setBlocked}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="label" value={label} />
                      <input type="hidden" name="q" value={q} />
                      <input type="hidden" name="blocked" value={String(!(u.is_blocked || suspended))} />
                      <ConfirmButton message={u.is_blocked || suspended ? "Liberar este usuário agora?" : "Bloquear este usuário? Ele não conseguirá assistir."} className={u.is_blocked || suspended ? btnGhost : btnDanger}>
                        {u.is_blocked ? "Desbloquear" : suspended ? "Liberar agora" : "Bloquear"}
                      </ConfirmButton>
                    </form>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
        {rows.length === 0 && !error && <p className="text-sm text-zinc-500">Nenhum usuário encontrado.</p>}
      </ul>
      <Pager basePath="/admin/usuarios" params={{ q: q || undefined }} page={page} hasMore={hasMore} pageSize={PAGE_SIZE} />
    </>
  );
}
