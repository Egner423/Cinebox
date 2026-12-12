import type { Metadata } from "next";
import { CatalogView, first, parsePage } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Buscar", robots: { index: false } };

export default async function SearchPage(props: PageProps<"/buscar">) {
  const sp = await props.searchParams;
  const q = first(sp.q)?.trim().slice(0, 80) ?? "";
  return (
    <CatalogView
      heading={q ? `Resultados para “${q}”` : "Buscar"}
      description={q ? undefined : "Digite o nome de um filme ou série na barra de busca."}
      basePath="/buscar"
      showCategories={false}
      query={{ q: q || undefined, page: parsePage(sp.pagina) }}
    />
  );
}
