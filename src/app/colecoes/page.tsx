import type { Metadata } from "next";
import { getCollectionRows } from "@/lib/catalog";
import { TitleRow } from "@/components/TitleRow";

export const metadata: Metadata = { title: "Coleções" };

export default async function CollectionsPage() {
  let rows: Awaited<ReturnType<typeof getCollectionRows>> = [];
  let failed = false;
  try {
    rows = await getCollectionRows();
  } catch {
    failed = true;
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-6">
      <h1 className="font-display text-3xl text-white">Coleções</h1>
      <p className="mt-1 text-sm text-zinc-500">Sagas e séries de filmes, na ordem certa para assistir.</p>
      {failed ? (
        <p role="alert" className="mt-10 text-center text-sm text-red-300">Não foi possível carregar as coleções agora. Tente de novo.</p>
      ) : rows.length === 0 ? (
        <p className="mt-10 text-center text-sm text-zinc-500">Nenhuma coleção disponível ainda.</p>
      ) : (
        <div className="mt-6 space-y-8">
          {rows.map(({ collection, titles }) => (
            <TitleRow key={collection.id} heading={collection.name} titles={titles} />
          ))}
        </div>
      )}
    </main>
  );
}
