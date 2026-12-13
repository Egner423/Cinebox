/**
 * Leitura segura das variáveis públicas do Supabase.
 * Corrige o erro "Invalid path specified in request URL": ele acontece quando a URL
 * guardada tem caminho extra (ex.: https://xxx.supabase.co/rest/v1/), espaços ou aspas.
 * Aqui só o endereço base (https://xxx.supabase.co) é usado.
 * Obs.: as variáveis NEXT_PUBLIC_* precisam ser lidas literalmente para entrar no build.
 */
function clean(v: string | undefined) {
  return (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function supabaseUrl() {
  const raw = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!raw) throw new Error("Falta a variável NEXT_PUBLIC_SUPABASE_URL.");
  try {
    return new URL(raw).origin;
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL não é um endereço válido (use https://xxxx.supabase.co).");
  }
}

export function supabaseKey() {
  const key = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!key) throw new Error("Falta a variável NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return key;
}
