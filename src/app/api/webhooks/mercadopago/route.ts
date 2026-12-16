import { NextResponse } from "next/server";
import { getPayment, pixAutoEnabled, settleFromMp } from "@/lib/mercadopago";

/**
 * Aviso do Mercado Pago ("webhook"). O conteúdo do aviso NÃO é confiado: só o número do pagamento é usado
 * e o status real é consultado direto no Mercado Pago antes de liberar qualquer Premium.
 */
export async function POST(req: Request) {
  if (!pixAutoEnabled()) return NextResponse.json({ ok: false }, { status: 503 });
  const url = new URL(req.url);
  let id = url.searchParams.get("data.id") ?? url.searchParams.get("id");
  let type = url.searchParams.get("type") ?? url.searchParams.get("topic");
  try {
    const body = (await req.json()) as { type?: string; topic?: string; data?: { id?: string | number } };
    id = id ?? (body.data?.id !== undefined ? String(body.data.id) : null);
    type = type ?? body.type ?? body.topic ?? null;
  } catch {
    /* alguns avisos vêm só pela URL */
  }
  if (!id || !/^[A-Za-z0-9]{1,40}$/.test(id) || (type && type !== "order" && type !== "payment")) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  try {
    const result = await settleFromMp(await getPayment(id));
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    // Pagamento inexistente (ex.: aviso de teste do painel do Mercado Pago): nada a fazer, não precisa repetir.
    if (e instanceof Error && e.message === "Mercado Pago 404") return NextResponse.json({ ok: true, ignored: true });
    // Erro nosso ou do Mercado Pago: responde erro para ele tentar de novo mais tarde.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export function GET() {
  return NextResponse.json({ ok: true });
}
