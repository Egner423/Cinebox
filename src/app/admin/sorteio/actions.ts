"use server";

import { requireAdmin } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export type DrawResult =
  | { ok: true; winnerIndex: number; candidates: { name: string; avatar: string | null; days: number; points: number }[] }
  | { ok: false; error: string };

/** O sorteio é feito aqui no servidor (e gravado no banco); a roleta da tela só mostra o resultado. */
export async function runMonthlyDraw(month: string, prizeDays: number): Promise<DrawResult> {
  await requireAdmin();
  if (!/^\d{4}-\d{2}$/.test(month)) return { ok: false, error: "Mês inválido." };
  if (!Number.isInteger(prizeDays) || prizeDays < 1 || prizeDays > 90) return { ok: false, error: "Prêmio inválido (1 a 90 dias)." };
  const sb = await createServerSupabase();
  const { data, error } = await sb.rpc("admin_draw_monthly", { p_month: `${month}-01`, p_prize_days: prizeDays });
  if (error || !data) return { ok: false, error: error?.message ?? "Não foi possível sortear." };
  const r = data as { winner_index: number; candidates: { name: string; avatar: string | null; days: number; points: number }[] };
  return { ok: true, winnerIndex: r.winner_index, candidates: r.candidates };
}
