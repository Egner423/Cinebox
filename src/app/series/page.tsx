import type { Metadata } from "next";
import { CatalogView, first, parsePage } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Séries" };

export default async function SeriesPage(props: PageProps<"/series">) {
  const sp = await props.searchParams;
  return (
    <CatalogView
      heading="Séries"
      description="Todas as séries do catálogo, das mais novas às mais antigas."
      basePath="/series"
      query={{ kind: "series", anime: false, category: first(sp.categoria), page: parsePage(sp.pagina) }}
    />
  );
}
