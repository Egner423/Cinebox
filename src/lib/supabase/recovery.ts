import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/**
 * Cliente só para recuperar senha. Usa o fluxo "implícito": o link do e-mail traz tudo
 * que precisa, então funciona mesmo se a pessoa abrir o e-mail em outro navegador ou aparelho.
 * Não guarda sessão (nada fica logado depois da troca).
 */
export function getRecoveryClient(detectSessionInUrl: boolean) {
  return createClient<Database>(supabaseUrl(), supabaseKey(), {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl },
  });
}
