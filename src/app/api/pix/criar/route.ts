import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createPixPayment, mpToken, pixAutoEnabled } from "@/lib/mercadopago";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // chamadas do próprio app (WebView) podem não enviar Origin
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Origem inválida." }, 403);
  if (!pixAutoEnabled()) return json({ error: "O Pix automático ainda não está disponível." }, 503);

  let planId = "";
  try {
    planId = String(((await req.json()) as { planId?: unknown }).planId ?? "");
  } catch {
    return json({ error: "Pedido inválido." }, 400);
  }

  const sb = await createServerSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return json({ error: "Faça login para continuar." }, 401);

  const { data: start, error } = await sb.rpc("start_pix_charge", { p_plan_id: planId });
  if (error || !start) {
    const msg = error?.message ?? "";
    if (/suspensa/i.test(msg)) return json({ error: "Sua conta está suspensa." }, 403);
    if (/Muitas/i.test(msg)) return json({ error: "Muitas tentativas. Tente novamente em alguns minutos." }, 429);
    if (/Plano/i.test(msg)) return json({ error: "Plano inválido." }, 400);
    return json({ error: "Não foi possível gerar o Pix agora." }, 500);
  }

  const raw = auth.user.email ?? "";
  // Só para o modo de teste do Mercado Pago (exige e-mail de comprador de teste). Em produção, não definir.
  const testRaw = (process.env.MERCADOPAGO_TEST_PAYER_EMAIL ?? "").trim();
  const testEmail = testRaw.includes("@") ? testRaw : "";
  const realEmail = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(raw) && !/\.local$/i.test(raw) ? raw : "cliente@cinebox.app";
  const email = testEmail || realEmail;
  const site = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  try {
    void mpToken();
    const pay = await createPixPayment({
      amountCents: start.amount_cents,
      description: `CINEBOX Premium - ${start.plan_days} dias`,
      email,
      reference: start.id,
      notificationUrl: `${site}/api/webhooks/mercadopago`,
      expiresAt,
    });
    const qr = pay.point_of_interaction?.transaction_data;
    if (!qr?.qr_code) throw new Error("sem QR");
    const { error: attachError } = await sb.rpc("attach_pix_charge", {
      p_charge_id: start.id,
      p_mp_payment_id: String(pay.id),
      p_qr_code: qr.qr_code,
      p_qr_base64: qr.qr_code_base64 ?? "",
      p_expires_at: pay.date_of_expiration ?? expiresAt.toISOString(),
    });
    if (attachError) throw attachError;
    return json({
      chargeId: start.id,
      amountCents: start.amount_cents,
      qrCode: qr.qr_code,
      qrBase64: qr.qr_code_base64 ?? "",
      expiresAt: pay.date_of_expiration ?? expiresAt.toISOString(),
    });
  } catch (e) {
    console.error("[pix/criar]", e instanceof Error ? e.message : JSON.stringify(e));
    return json({ error: "Não foi possível gerar o Pix agora. Tente de novo em instantes." }, 502);
  }
}
