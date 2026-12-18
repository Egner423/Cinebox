import type { Metadata } from "next";
import { CatalogView, first, parsePage } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Filmes" };

export default async function MoviesPage(props: PageProps<"/filmes">) {
  const sp = await props.searchParams;
  return (
    <CatalogView
      heading="Filmes"
      description="Todos os filmes do catálogo, dos mais novos aos mais antigos."
      basePath="/filmes"
      query={{ kind: "movie", anime: false, category: first(sp.categoria), page: parsePage(sp.pagina) }}
    />
  );
}
