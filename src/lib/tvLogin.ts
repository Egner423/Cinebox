import { supabaseKey, supabaseUrl } from "@/lib/env";

/** Chama a função "tv-login" do Supabase (entrar na TV pelo celular). */
export async function tvLoginCall<T>(body: Record<string, unknown>, accessToken?: string): Promise<{ status: number; data: T }> {
  const res = await fetch(`${supabaseUrl()}/functions/v1/tv-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseKey(),
      Authorization: `Bearer ${accessToken ?? supabaseKey()}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}
