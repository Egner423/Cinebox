import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

/**
 * Cliente anônimo, sem cookies. Usado só para o catálogo público, que pode
 * ser guardado em cache e compartilhado entre todos os visitantes.
 * A RLS garante que apenas títulos publicados são retornados.
 */
export function createPublicSupabase() {
  return createClient<Database>(
    supabaseUrl(),
    supabaseKey(),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
