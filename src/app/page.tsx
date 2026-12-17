import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { HeroCarousel } from "@/components/HeroCarousel";
import { TitleRow } from "@/components/TitleRow";
import { ContinueWatchingRow } from "@/components/ContinueWatchingRow";
import { getCategoryRows, getCollectionRows, getFeatured, getLatest, getTopWeek } from "@/lib/catalog";

// A home é gerada uma vez e renovada a cada 5 minutos (ou na hora, quando o admin salva algo).
export const revalidate = 300;

export default async function HomePage() {
  const [featured, latest, movies, series, categoryRows, top, collectionRows] = await Promise.all([
    getFeatured(),
    getLatest("all", 14),
    getLatest("movie", 14),
    getLatest("series", 14),
    getCategoryRows(6, 14),
    getTopWeek(),
    getCollectionRows(),
  ]);

  if (latest.length === 0) {
    return (
      <main className="grid min-h-[80svh] place-items-center px-6 pt-16 text-center">
        <div className="animate-fade-up">
          <Clapperboard className="mx-auto mb-5 text-gold-500" size={48} />
          <h1 className="font-display text-3xl text-white">O catálogo está sendo montado</h1>
          <p className="mx-auto mt-3 max-w-md text-zinc-400">
            Em breve, filmes e séries aparecem aqui. Volte daqui a pouco.
          </p>
          <Link
            href="/entrar"
            className="mt-6 inline-block rounded-full border border-gold-500/50 px-6 py-2.5 text-sm text-gold-300 transition hover:bg-gold-500/10"
          >
            Entrar na conta
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main>
      <HeroCarousel items={featured} />
      <div className="relative z-10 -mt-10 space-y-10 sm:-mt-16">
        <ContinueWatchingRow />
        <TitleRow heading="Top 10 da semana" titles={top} ranked />
        <TitleRow heading="Novidades" titles={latest} />
        {collectionRows.map(({ collection, titles }) => (
          <TitleRow key={collection.id} heading={`Coleção · ${collection.name}`} titles={titles} />
        ))}
        <TitleRow heading="Filmes" titles={movies} href="/filmes" />
        <TitleRow heading="Séries" titles={series} href="/series" lazy />
        {categoryRows.map(({ category, titles }) => (
          <TitleRow
            key={category.id}
            heading={category.name}
            titles={titles}
            lazy
            href={`/filmes?categoria=${category.slug}`}
          />
        ))}
      </div>
    </main>
  );
}
