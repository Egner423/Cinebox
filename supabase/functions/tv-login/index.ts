// Entrar na TV pelo celular.
//  create  (TV, sem login):   gera um código curto e um segredo que só a TV conhece.
//  approve (celular logado):  o dono da conta digita o código e libera a TV.
//  poll    (TV):              quando liberado, entrega UMA vez um token de uso único para a TV entrar na conta.
// A chave de serviço fica só aqui dentro (nunca no app, no site ou no GitHub).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem letras/números parecidos (0/O, 1/I)
const TTL_MS = 10 * 60 * 1000;

function randomCode(len = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
function randomHex(len = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(len)), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
const normCode = (c: unknown) => (typeof c === "string" ? c.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid" }, 400);
  }

  try {
    if (body.action === "create") {
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
      const since = new Date(Date.now() - 60_000).toISOString();
      const { count } = await admin.from("tv_login_codes").select("code", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since);
      if ((count ?? 0) >= 10) return json({ error: "rate" }, 429);
      // limpeza: códigos antigos
      await admin.from("tv_login_codes").delete().lt("created_at", new Date(Date.now() - 3600_000).toISOString());
      const secret = randomHex();
      const secret_hash = await sha256(secret);
      for (let i = 0; i < 5; i++) {
        const code = randomCode();
        const expires_at = new Date(Date.now() + TTL_MS).toISOString();
        const { error } = await admin.from("tv_login_codes").insert({ code, secret_hash, ip, expires_at });
        if (!error) return json({ code, secret, expires_at });
      }
      return json({ error: "server" }, 500);
    }

    if (body.action === "approve") {
      const auth = req.headers.get("authorization") ?? "";
      const token = auth.replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "auth" }, 401);
      const { data: u, error: uErr } = await admin.auth.getUser(token);
      if (uErr || !u.user) return json({ error: "auth" }, 401);
      const { data: prof } = await admin.from("profiles").select("role, is_blocked, display_name").eq("id", u.user.id).maybeSingle();
      if (prof?.role === "admin") return json({ error: "admin" }, 403); // a conta do administrador nunca entra por código
      if (prof?.is_blocked) return json({ error: "blocked" }, 403);
      const code = normCode(body.code);
      if (code.length !== 6) return json({ error: "code" }, 400);
      const { data: row } = await admin.from("tv_login_codes").select("code, status, expires_at").eq("code", code).maybeSingle();
      if (!row || row.status !== "pending" || new Date(row.expires_at).getTime() < Date.now()) return json({ error: "code" }, 404);
      const { error } = await admin
        .from("tv_login_codes")
        .update({ status: "approved", user_id: u.user.id, approved_at: new Date().toISOString() })
        .eq("code", code)
        .eq("status", "pending");
      if (error) return json({ error: "server" }, 500);
      return json({ ok: true, name: prof?.display_name ?? null });
    }

    if (body.action === "poll") {
      const code = normCode(body.code);
      const secret = typeof body.secret === "string" ? body.secret : "";
      if (code.length !== 6 || secret.length < 16) return json({ error: "invalid" }, 400);
      const { data: row } = await admin.from("tv_login_codes").select("*").eq("code", code).maybeSingle();
      if (!row || row.secret_hash !== (await sha256(secret))) return json({ status: "expired" });
      if (row.status === "consumed" || new Date(row.expires_at).getTime() < Date.now()) return json({ status: "expired" });
      if (row.status === "pending") return json({ status: "pending" });
      // liberado: troca (uma única vez) por um token de uso único
      const { data: claimed } = await admin
        .from("tv_login_codes")
        .update({ status: "consumed", consumed_at: new Date().toISOString() })
        .eq("code", code)
        .eq("status", "approved")
        .select("user_id")
        .maybeSingle();
      if (!claimed?.user_id) return json({ status: "expired" });
      const { data: user } = await admin.auth.admin.getUserById(claimed.user_id);
      const email = user?.user?.email;
      if (!email) return json({ status: "error" }, 500);
      const { data: link, error: lErr } = await admin.auth.admin.generateLink({ type: "magiclink", email });
      const tokenHash = link?.properties?.hashed_token;
      if (lErr || !tokenHash) return json({ status: "error" }, 500);
      return json({ status: "approved", token_hash: tokenHash });
    }

    return json({ error: "action" }, 400);
  } catch (_e) {
    return json({ error: "server" }, 500);
  }
});
