import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/lib/database.types";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** Cliente do navegador (usa a sessão do usuário logado). */
export function getBrowserClient() {
  if (!client) {
    client = createBrowserClient<Database>(
      supabaseUrl(),
      supabaseKey(),
    );
  }
  return client;
}
