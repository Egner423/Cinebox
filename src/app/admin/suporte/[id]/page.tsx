import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Card, Flash, PageHeader, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { first } from "@/components/CatalogView";
import { replySupport, setSupportStatus } from "@/app/admin/actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Conversa de suporte" };

export default async function SupportThread(props: PageProps<"/admin/suporte/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createServerSupabase();
  const { data: t } = await sb.from("support_tickets").select("id, user_id, status").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: msgs }, { data: p }] = await Promise.all([
    sb.from("support_messages").select("id, sender, body, created_at").eq("ticket_id", id).order("created_at", { ascending: true }).limit(500),
    sb.from("profiles").select("display_name, username, premium_until").eq("id", t.user_id).maybeSingle(),
  ]);
  await sb.rpc("support_admin_set", { p_ticket: id, p_status: "read" });

  return (
    <>
      <AutoRefresh seconds={8} />
      <PageHeader
        title={p?.display_name || p?.username || "Usuário"}
        description={t.status === "open" ? "Conversa aberta" : "Conversa encerrada"}
        actions={<Link href="/admin/suporte" className={btnGhost}>Todas as conversas</Link>}
      />
      <Flash ok={first(sp.ok)} error={first(sp.erro)} />
      <div className="space-y-2 rounded-2xl border border-white/10 bg-ink-900 p-3">
        {(msgs ?? []).map((m) => (
          <div key={m.id} className={cn("flex", m.sender === "admin" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm", m.sender === "admin" ? "rounded-br-sm bg-gradient-to-br from-gold-300 to-gold-600 text-black" : "rounded-bl-sm bg-ink-700 text-zinc-100")}>
              {m.body}
              <span className="mt-1 block text-[10px] opacity-60">{new Date(m.created_at).toLocaleString("pt-BR")}</span>
            </div>
          </div>
        ))}
      </div>
      <Card className="mt-4">
        <form action={replySupport} className="space-y-3">
          <input type="hidden" name="ticket" value={id} />
          <textarea name="body" required maxLength={1000} rows={3} placeholder="Escreva a resposta…" className={inputCls} />
          <button className={btnGold}>Responder</button>
        </form>
        <form action={setSupportStatus} className="mt-3">
          <input type="hidden" name="ticket" value={id} />
          <input type="hidden" name="status" value={t.status === "open" ? "closed" : "open"} />
          <button className={btnGhost}>{t.status === "open" ? "Encerrar conversa" : "Reabrir conversa"}</button>
        </form>
      </Card>
    </>
  );
}
