import "server-only";
import { createPublicSupabase } from "@/lib/supabase/public";

// MERCADOPAGO_API_BASE só existe para testes locais; em produção usa o endereço oficial.
const BASE = (process.env.MERCADOPAGO_API_BASE || "https://api.mercadopago.com").replace(/\/$/, "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mpToken() {
  return (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim();
}

export function pixAutoEnabled() {
  return !!mpToken() && !!(process.env.PIX_WEBHOOK_SECRET ?? "").trim();
}

/** Pedido do Mercado Pago já normalizado (API "Orders" do Checkout Transparente). */
export type MpPayment = {
  id: string;
  status: "approved" | "pending" | "cancelled" | "expired";
  transaction_amount: number;
  currency_id?: string;
  external_reference?: string | null;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
  date_of_expiration?: string | null;
};

type MpOrder = {
  id: string;
  status?: string;
  status_detail?: string;
  total_amount?: string | number;
  external_reference?: string | null;
  transactions?: {
    payments?: {
      id?: string;
      status?: string;
      date_of_expiration?: string | null;
      payment_method?: { qr_code?: string; qr_code_base64?: string };
    }[];
  };
};

function normalize(o: MpOrder): MpPayment {
  const pay = o.transactions?.payments?.[0];
  const st = (o.status ?? "").toLowerCase();
  const status: MpPayment["status"] =
    st === "processed" || st === "paid"
      ? "approved"
      : st === "expired"
        ? "expired"
        : st === "canceled" || st === "cancelled" || st === "failed"
          ? "cancelled"
          : "pending";
  return {
    id: String(o.id),
    status,
    transaction_amount: Number(o.total_amount ?? 0),
    currency_id: "BRL",
    external_reference: o.external_reference ?? null,
    point_of_interaction: { transaction_data: { qr_code: pay?.payment_method?.qr_code, qr_code_base64: pay?.payment_method?.qr_code_base64 } },
    date_of_expiration: pay?.date_of_expiration ?? null,
  };
}

async function mp<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${mpToken()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    // Detalhe só no log do servidor (nunca mostrado ao usuário); não contém chaves.
    const detail = (await res.text().catch(() => "")).slice(0, 500);
    console.error(`[mercadopago] ${init.method ?? "GET"} ${path} -> ${res.status} ${detail}`);
    throw new Error(`Mercado Pago ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function createPixPayment(args: {
  amountCents: number;
  description: string;
  email: string;
  reference: string;
  notificationUrl: string;
  expiresAt: Date;
}): Promise<MpPayment> {
  const amount = (args.amountCents / 100).toFixed(2);
  const o = await mp<MpOrder>("/v1/orders", {
    method: "POST",
    headers: { "X-Idempotency-Key": args.reference },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      total_amount: amount,
      external_reference: args.reference,
      description: args.description,
      payer: { email: args.email },
      transactions: {
        payments: [{ amount, payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: "PT30M" }],
      },
    }),
  });
  const n = normalize(o);
  if (!n.date_of_expiration) n.date_of_expiration = args.expiresAt.toISOString();
  return n;
}

export async function getPayment(id: string | number): Promise<MpPayment> {
  return normalize(await mp<MpOrder>(`/v1/orders/${encodeURIComponent(String(id))}`));
}

/**
 * Se o pagamento está aprovado no Mercado Pago (fonte da verdade), confirma a cobrança no banco
 * e libera o Premium. Nunca confia em dados recebidos pelo aviso: tudo vem da consulta ao Mercado Pago.
 */
export async function settleFromMp(p: MpPayment): Promise<"paid" | "pending" | "ignored"> {
  if (p.status !== "approved") return "pending";
  const ref = p.external_reference ?? "";
  if (!UUID.test(ref) || (p.currency_id && p.currency_id !== "BRL")) return "ignored";
  const secret = (process.env.PIX_WEBHOOK_SECRET ?? "").trim();
  const { data, error } = await createPublicSupabase().rpc("confirm_pix_charge", {
    p_charge_id: ref,
    p_mp_payment_id: String(p.id),
    p_amount_cents: Math.round(p.transaction_amount * 100),
    p_secret: secret,
  });
  if (error) throw new Error(`confirm_pix_charge: ${error.message}`);
  return data?.ok ? "paid" : "ignored";
}
