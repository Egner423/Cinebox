import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { MarkAnnouncementsSeen } from "@/components/NewsBell";
import { formatDateTime } from "@/lib/premium";

export const metadata: Metadata = { title: "Novidades" };
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("announcements")
    .select("id, title, body, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(50);
  const latest = data?.[0]?.created_at ?? null;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-10 pt-24 sm:px-6">
      <MarkAnnouncementsSeen latest={latest} />
      <h1 className="font-display text-3xl text-white">Novidades</h1>
      <p className="mt-1 text-sm text-zinc-500">Avisos do CINEBOX.</p>
      {error && <p className="mt-6 text-sm text-red-300">Não foi possível carregar as novidades. Tente de novo.</p>}
      <ul className="mt-6 space-y-3">
        {(data ?? []).map((a) => (
          <li key={a.id} className="rounded-2xl border border-white/10 bg-ink-900 p-4">
            <h2 className="font-semibold text-white">{a.title}</h2>
            <p className="mt-0.5 text-xs text-zinc-500">{formatDateTime(a.created_at)}</p>
            {a.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{a.body}</p>}
          </li>
        ))}
      </ul>
      {!error && (data ?? []).length === 0 && (
        <div className="mt-10 text-center text-zinc-500">
          <Bell className="mx-auto mb-3" size={32} />
          Nenhum aviso por enquanto.
        </div>
      )}
    </main>
  );
}
