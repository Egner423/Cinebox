import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { Pager } from "@/components/Pager";
import { TitleCard } from "@/components/TitleCard";
import { parsePage } from "@/components/CatalogView";
import { PAGE_SIZE, type TitleCardData } from "@/lib/catalog";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Minha Lista", robots: { index: false } };

export default async function MyListPage(props: PageProps<"/minha-lista">) {
  const user = await requireUser("/minha-lista");
  const page = parsePage((await props.searchParams).pagina);
  const from = (page - 1) * PAGE_SIZE;

  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("my_list")
    .select(
      "added_at, titles(id, slug, kind, title, release_year, has_video, poster_path, tmdb_poster_path, banner_path, tmdb_backdrop_path)",
    )
    .eq("user_id", user.id)
    .order("added_at", { ascending: false })
    .range(from, from + PAGE_SIZE);
  if (error) throw new Error(`Falha ao carregar a lista: ${error.message}`);

  const rows = (data ?? []) as unknown as Array<{ titles: TitleCardData | null }>;
  const items = rows
    .slice(0, PAGE_SIZE)
    .map((r) => r.titles)
    .filter((t): t is TitleCardData => !!t);

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-8 pt-24 sm:px-6 lg:px-10">
      <h1 className="mb-6 animate-fade-up font-display text-3xl text-white sm:text-4xl">Minha Lista</h1>

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-white/5 bg-ink-900 px-6 py-20 text-center">
          <Bookmark className="mb-4 text-gold-600" size={36} />
          <p className="font-display text-lg text-white">Sua lista está vazia</p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            Toque em “Minha Lista” na página de um filme ou série para guardar aqui.
          </p>
          <Link
            href="/"
            className="mt-6 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
          >
            Explorar o catálogo
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((t) => (
            <li key={t.id}>
              <TitleCard title={t} />
            </li>
          ))}
        </ul>
      )}

      <Pager basePath="/minha-lista" page={page} hasMore={rows.length > PAGE_SIZE} pageSize={PAGE_SIZE} />
    </main>
  );
}
