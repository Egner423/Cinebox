/** Utilidades de Premium. A regra de verdade (quem pode assistir) vive no banco; isto é só exibição. */

export function isPremiumActive(premiumUntil: string | null | undefined) {
  return !!premiumUntil && new Date(premiumUntil).getTime() > Date.now();
}

export function daysLeft(premiumUntil: string | null | undefined) {
  if (!isPremiumActive(premiumUntil)) return 0;
  const ms = new Date(premiumUntil as string).getTime() - Date.now();
  return Math.max(1, Math.ceil(ms / 86_400_000));
}

export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const TZ = "America/Sao_Paulo";

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ });
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
}

export const PAYMENT_STATUS: Record<"pending" | "approved" | "rejected", { label: string; cls: string }> = {
  pending: { label: "Pendente", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  approved: { label: "Aprovado", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  rejected: { label: "Recusado", cls: "border-red-500/40 bg-red-500/10 text-red-300" },
};
