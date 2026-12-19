import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatDate, formatDateTime, isPremiumActive } from "@/lib/premium";
import { Badge, Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Histórico do usuário" };
export const dynamic = "force-dynamic";

type Activity = {
  history: { title: string; kind: string; season_number: number | null; episode_number: number | null; episode_name: string | null; position_seconds: number; duration_seconds: number | null; completed: boolean; updated_at: string }[];
  devices: { name: string; created_at: string; last_seen: string }[];
  payments: { plan_days: number; amount_cents: number; status: string; created_at: string }[];
  points: number;
  watched: number;
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const STATUS: Record<string, string> = { approved: "Aprovado", pending: "Pendente", rejected: "Recusado" };

export default async function UserHistoryPage({ params }: PageProps<"/admin/usuarios/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await createServerSupabase();
  const { data: profile } = await sb.from("profiles").select("display_name, username, premium_until, is_blocked, created_at").eq("id", id).maybeSingle();
  if (!profile) notFound();
  const { data, error } = await sb.rpc("admin_user_activity", { p_user: id });
  const a = (data ?? null) as Activity | null;
  const premium = isPremiumActive(profile.premium_until);

  return (
    <>
      <Link href="/admin/usuarios" className="mb-3 inline-flex items-center gap-1.5 text-sm text-gold-300">
        <ArrowLeft size={14} /> Voltar para usuários
      </Link>
      <PageHeader title={profile.display_name || profile.username || "Usuário"} description={`Conta criada em ${formatDate(profile.created_at)}`} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Badge tone={premium ? "gold" : "gray"}>{premium ? `Premium até ${formatDate(profile.premium_until)}` : "Free"}</Badge>
        {profile.is_blocked && <Badge tone="red">Bloqueado</Badge>}
        {a && <Badge>{a.watched} assistidos</Badge>}
        {a && <Badge>{a.points} pontos</Badge>}
      </div>
      {(error || !a) && <p className="mb-4 text-sm text-red-300">Não foi possível carregar o histórico.</p>}

      {a && (
        <>
          <h2 className="mb-2 font-display text-lg text-white">O que assistiu</h2>
          <ul className="space-y-2">
            {a.history.map((h, i) => (
              <li key={i}>
                <Card>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold text-white">{h.title}</p>
                    <p className="text-xs text-zinc-500">{formatDateTime(h.updated_at)}</p>
                  </div>
                  {h.episode_number != null && (
                    <p className="text-sm text-zinc-300">
                      T{h.season_number} · Ep. {h.episode_number}
                      {h.episode_name ? ` — ${h.episode_name}` : ""}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-zinc-500">
                    {h.completed ? "Assistiu até o fim" : `Parou em ${mmss(h.position_seconds)}${h.duration_seconds ? ` de ${mmss(h.duration_seconds)}` : ""}`}
                  </p>
                </Card>
              </li>
            ))}
            {a.history.length === 0 && <p className="text-sm text-zinc-500">Este usuário ainda não assistiu nada.</p>}
          </ul>
          {a.history.length === 100 && <p className="mt-2 text-xs text-zinc-500">Mostrando os 100 mais recentes.</p>}

          <h2 className="mb-2 mt-8 font-display text-lg text-white">Aparelhos</h2>
          <ul className="space-y-2">
            {a.devices.map((d, i) => (
              <li key={i}>
                <Card>
                  <p className="font-semibold text-white">{d.name}</p>
                  <p className="text-xs text-zinc-500">
                    Entrou em {formatDateTime(d.created_at)} · visto por último em {formatDateTime(d.last_seen)}
                  </p>
                </Card>
              </li>
            ))}
            {a.devices.length === 0 && <p className="text-sm text-zinc-500">Nenhum aparelho registrado.</p>}
          </ul>

          <h2 className="mb-2 mt-8 font-display text-lg text-white">Pagamentos</h2>
          <ul className="space-y-2">
            {a.payments.map((p, i) => (
              <li key={i}>
                <Card>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold text-white">
                      {p.plan_days} dias · {brl(p.amount_cents)}
                    </p>
                    <Badge tone={p.status === "approved" ? "green" : p.status === "pending" ? "amber" : "red"}>{STATUS[p.status] ?? p.status}</Badge>
                  </div>
                  <p className="text-xs text-zinc-500">{formatDateTime(p.created_at)}</p>
                </Card>
              </li>
            ))}
            {a.payments.length === 0 && <p className="text-sm text-zinc-500">Nenhum pagamento.</p>}
          </ul>
        </>
      )}
    </>
  );
}
