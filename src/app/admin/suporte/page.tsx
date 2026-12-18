import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Badge, Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Suporte" };

export default async function AdminSupportPage() {
  const sb = await createServerSupabase();
  const { data: tickets } = await sb
    .from("support_tickets")
    .select("id, user_id, status, admin_unread, last_message_at")
    .order("admin_unread", { ascending: false })
    .order("last_message_at", { ascending: false })
    .limit(100);
  const list = tickets ?? [];
  const ids = list.map((t) => t.user_id);
  const { data: profs } = ids.length ? await sb.from("profiles").select("id, display_name, username").in("id", ids) : { data: [] };
  const nameOf = (uid: string) => {
    const p = profs?.find((x) => x.id === uid);
    return p?.display_name || p?.username || "Usuário";
  };
  const { data: lasts } = list.length
    ? await sb.from("support_messages").select("ticket_id, body, sender, created_at").in("ticket_id", list.map((t) => t.id)).order("created_at", { ascending: false }).limit(400)
    : { data: [] };

  return (
    <>
      <AutoRefresh seconds={10} />
      <PageHeader title="Suporte" description="Conversas com os usuários. Mensagens novas aparecem no topo." />
      {list.length === 0 ? (
        <Card className="text-center text-sm text-zinc-500">Nenhuma conversa ainda.</Card>
      ) : (
        <ul className="space-y-2">
          {list.map((t) => {
            const last = lasts?.find((m) => m.ticket_id === t.id);
            return (
              <li key={t.id}>
                <Link href={`/admin/suporte/${t.id}`} className="block rounded-2xl border border-white/10 bg-ink-900 p-3 transition hover:border-gold-500/40">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-medium text-white">{nameOf(t.user_id)}</p>
                    <span className="flex shrink-0 gap-1.5">
                      {t.admin_unread && <Badge tone="red">Nova</Badge>}
                      <Badge tone={t.status === "open" ? "green" : "gray"}>{t.status === "open" ? "Aberta" : "Encerrada"}</Badge>
                    </span>
                  </div>
                  {last && (
                    <p className="mt-1 line-clamp-2 text-sm text-zinc-400">
                      {last.sender === "admin" ? "Você: " : ""}
                      {last.body}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-zinc-600">{new Date(t.last_message_at).toLocaleString("pt-BR")}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
