import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Cliente anônimo, sem cookies. Usado só para o catálogo público, que pode
 * ser guardado em cache e compartilhado entre todos os visitantes.
 * A RLS garante que apenas títulos publicados são retornados.
 */
export function createPublicSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
