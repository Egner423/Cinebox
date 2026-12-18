import type { Metadata } from "next";
import { CatalogView, first, parsePage } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Animes" };

export default async function AnimesPage(props: PageProps<"/animes">) {
  const sp = await props.searchParams;
  return (
    <CatalogView
      heading="Animes"
      description="Todos os animes do catálogo, dos mais novos aos mais antigos."
      basePath="/animes"
      query={{ anime: true, category: first(sp.categoria), page: parsePage(sp.pagina) }}
    />
  );
}
