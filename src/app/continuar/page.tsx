import type { Metadata } from "next";
import Link from "next/link";
import { History, X } from "lucide-react";
import { ContinueCard, type ContinueItem } from "@/components/ContinueWatchingRow";
import { Pager } from "@/components/Pager";
import { parsePage } from "@/components/CatalogView";
import { PAGE_SIZE } from "@/lib/catalog";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { removeFromHistory } from "@/app/actions";

export const metadata: Metadata = { title: "Continuar assistindo", robots: { index: false } };

export default async function ContinuePage(props: PageProps<"/continuar">) {
  const user = await requireUser("/continuar");
  const page = parsePage((await props.searchParams).pagina);
  const from = (page - 1) * PAGE_SIZE;

  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("watch_history")
    .select(
      "position_seconds, duration_seconds, completed, titles(id, slug, kind, title, release_year, has_video, poster_path, tmdb_poster_path, banner_path, tmdb_backdrop_path)",
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .range(from, from + PAGE_SIZE);
  if (error) throw new Error(`Falha ao carregar o histórico: ${error.message}`);

  const rows = (data ?? []) as unknown as ContinueItem[];
  const items = rows.slice(0, PAGE_SIZE).filter((r) => r.titles);

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-8 pt-24 sm:px-6 lg:px-10">
      <h1 className="mb-6 animate-fade-up font-display text-3xl text-white sm:text-4xl">Continuar assistindo</h1>

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-white/5 bg-ink-900 px-6 py-20 text-center">
          <History className="mb-4 text-gold-600" size={36} />
          <p className="font-display text-lg text-white">Nada por aqui ainda</p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            Quando você começar a assistir algo, ele aparece aqui para continuar de onde parou.
          </p>
          <Link
            href="/"
            className="mt-6 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
          >
            Explorar o catálogo
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.titles.id}>
              <ContinueCard item={item} />
              <form action={removeFromHistory} className="mt-1">
                <input type="hidden" name="titleId" value={item.titles.id} />
                <button
                  type="submit"
                  className="flex items-center gap-1 text-xs text-zinc-500 transition hover:text-red-400"
                >
                  <X size={12} /> Remover do histórico
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <Pager basePath="/continuar" page={page} hasMore={rows.length > PAGE_SIZE} pageSize={PAGE_SIZE} />
    </main>
  );
}
