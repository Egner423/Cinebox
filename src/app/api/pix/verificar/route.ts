import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getPayment, pixAutoEnabled, settleFromMp } from "@/lib/mercadopago";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Consulta o status de uma cobrança do próprio usuário (e confirma, se o Mercado Pago já registrou o pagamento). */
export async function POST(req: Request) {
  if (!pixAutoEnabled()) return json({ error: "Indisponível." }, 503);
  let chargeId = "";
  try {
    chargeId = String(((await req.json()) as { chargeId?: unknown }).chargeId ?? "");
  } catch {
    return json({ error: "Pedido inválido." }, 400);
  }
  if (!UUID.test(chargeId)) return json({ error: "Pedido inválido." }, 400);

  const sb = await createServerSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return json({ error: "Faça login para continuar." }, 401);

  const { data: charge } = await sb
    .from("pix_charges")
    .select("id, status, mp_payment_id, expires_at")
    .eq("id", chargeId)
    .maybeSingle();
  if (!charge) return json({ error: "Cobrança não encontrada." }, 404);
  if (charge.status === "paid") return json({ status: "paid" });
  if (!charge.mp_payment_id) return json({ status: "pending" });

  try {
    const pay = await getPayment(charge.mp_payment_id);
    const result = await settleFromMp(pay);
    if (result === "paid") return json({ status: "paid" });
    if (["cancelled", "rejected", "expired"].includes(pay.status)) return json({ status: "expired" });
  } catch {
    return json({ status: "pending", warning: true });
  }
  const expired = charge.expires_at ? new Date(charge.expires_at).getTime() < Date.now() - 60_000 : false;
  return json({ status: expired ? "expired" : "pending" });
}
