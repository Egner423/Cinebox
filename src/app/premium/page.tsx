import type { Metadata } from "next";
import { Ban, Check, Crown } from "lucide-react";
import { PremiumCheckout } from "@/components/PremiumCheckout";
import { getProfile, requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { pixAutoEnabled } from "@/lib/mercadopago";
import {
  PAYMENT_STATUS,
  daysLeft,
  formatBRL,
  formatDate,
  formatDateTime,
  isPremiumActive,
} from "@/lib/premium";

export const metadata: Metadata = { title: "Premium", robots: { index: false } };

export default async function PremiumPage() {
  const user = await requireUser("/premium");
  const profile = await getProfile();
  const sb = await createServerSupabase();

  const [{ data: plans }, { data: setting }, { data: payments }] = await Promise.all([
    sb.from("plans").select("id, name, days, price_cents").eq("is_active", true).order("sort_order"),
    sb.from("app_settings").select("key, value").in("key", ["payment_instructions", "pix_key"]),
    sb
      .from("payments")
      .select("id, plan_id, amount_cents, status, created_at, reviewed_at, reject_reason, plan_days, receipt_path")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const premium = isPremiumActive(profile?.premium_until);
  const planName = new Map((plans ?? []).map((p) => [p.id, p.name]));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-24 sm:px-6">
      <header className="animate-fade-up text-center">
        <Crown className="mx-auto mb-3 text-gold-400" size={40} />
        <h1 className="font-display text-3xl text-white sm:text-4xl">
          CINEBOX <span className="gold-text">Premium</span>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-400">
          Assista sem anúncios antes dos filmes e episódios e ganhe a identificação Premium.
        </p>
      </header>

      <ul className="mx-auto mt-6 grid max-w-md gap-2 text-sm text-zinc-300">
        {["Sem anúncios antes dos filmes e episódios", "Acesso aos recursos exclusivos Premium", "Selo Premium no seu perfil"].map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Check size={16} className="shrink-0 text-gold-400" /> {t}
          </li>
        ))}
      </ul>

      {profile?.is_blocked ? (
        <p className="mt-8 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          <Ban size={18} /> Sua conta está suspensa. Fale com o suporte.
        </p>
      ) : (
        <>
          {premium && (
            <p className="mt-8 rounded-xl border border-gold-500/30 bg-gold-500/10 p-4 text-center text-sm text-gold-200">
              Seu Premium vence em <strong>{formatDate(profile?.premium_until)}</strong> ({daysLeft(profile?.premium_until)} dias
              restantes). Se renovar agora, o novo período é somado ao que ainda resta.
            </p>
          )}
          <div className="mt-8">
            <PremiumCheckout
              userId={user.id}
              plans={plans ?? []}
              instructions={setting?.find((r) => r.key === "payment_instructions")?.value ?? ""}
              pixKey={setting?.find((r) => r.key === "pix_key")?.value ?? ""}
              isPremium={premium}
              autoPix={pixAutoEnabled()}
            />
          </div>
        </>
      )}

      <section className="mt-12">
        <h2 className="mb-3 font-display text-xl text-white">Meus pagamentos</h2>
        {(payments ?? []).length === 0 ? (
          <p className="rounded-xl border border-white/5 bg-ink-900 p-5 text-center text-sm text-zinc-500">
            Você ainda não enviou nenhum pagamento.
          </p>
        ) : (
          <ul className="space-y-2">
            {(payments ?? []).map((p) => {
              const st = PAYMENT_STATUS[p.status];
              return (
                <li key={p.id} className="rounded-xl border border-white/10 bg-ink-900 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-white">
                        Plano {planName.get(p.plan_id) ?? `${p.plan_days} dias`} · {formatBRL(p.amount_cents)}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">Solicitado em {formatDateTime(p.created_at)}</p>
                      {p.reviewed_at && (
                        <p className="text-xs text-zinc-500">
                          {p.status === "approved" ? "Aprovado" : "Analisado"} em {formatDateTime(p.reviewed_at)}
                        </p>
                      )}
                      {p.reject_reason && <p className="mt-1 text-xs text-red-300">Motivo: {p.reject_reason}</p>}
                      <p className="mt-1 text-xs text-zinc-600">{p.receipt_path.startsWith("mercadopago:") ? "Pix automático" : "Comprovante enviado"}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
