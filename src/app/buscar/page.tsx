import type { Metadata } from "next";
import { CatalogView, first, parsePage } from "@/components/CatalogView";
import { SearchFilters } from "@/components/SearchFilters";
import { SearchRecorder } from "@/components/SearchRecorder";
import { getCategories } from "@/lib/catalog";

export const metadata: Metadata = { title: "Buscar", robots: { index: false } };

function yearRange(ano: string): { yearFrom?: number; yearTo?: number } {
  if (ano === "antes") return { yearTo: 1989 };
  if (/^(19|20)\d0$/.test(ano)) {
    const d = Number(ano);
    return d >= 2020 ? { yearFrom: d } : { yearFrom: d, yearTo: d + 9 };
  }
  return {};
}

export default async function SearchPage(props: PageProps<"/buscar">) {
  const sp = await props.searchParams;
  const q = first(sp.q)?.trim().slice(0, 80) ?? "";
  const tipoRaw = first(sp.tipo);
  const tipo = tipoRaw === "movie" || tipoRaw === "series" || tipoRaw === "anime" ? (tipoRaw as "movie" | "series" | "anime") : undefined;
  const categories = await getCategories();
  const categoria = categories.some((c) => c.slug === first(sp.categoria)) ? first(sp.categoria)! : "";
  const ano = /^(antes|(19|20)\d0)$/.test(first(sp.ano) ?? "") ? first(sp.ano)! : "";
  const ordem = first(sp.ordem) === "az" || first(sp.ordem) === "ano" ? (first(sp.ordem) as "az" | "ano") : "";
  const filtered = Boolean(q || tipo || categoria || ano || ordem);

  return (
    <CatalogView
      heading={q ? `Resultados para “${q}”` : "Buscar"}
      description={filtered ? undefined : "Digite o nome ou use os filtros para encontrar filmes e séries."}
      basePath="/buscar"
      showCategories={false}
      extraParams={{ tipo, ano: ano || undefined, ordem: ordem || undefined }}
      query={{
        q: q || undefined,
        kind: tipo === "movie" || tipo === "series" ? tipo : undefined,
        anime: tipo === "anime" ? true : tipo ? false : undefined,
        category: categoria || undefined,
        sort: ordem === "az" ? "az" : ordem === "ano" ? "year" : "recent",
        ...yearRange(ano),
        page: parsePage(sp.pagina),
      }}
    >
      {q && <SearchRecorder q={q} />}
      <SearchFilters values={{ q, tipo: tipo ?? "", categoria, ano, ordem }} categories={categories} />
    </CatalogView>
  );
}
