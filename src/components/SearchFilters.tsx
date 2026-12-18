"use client";

import { useRouter } from "next/navigation";
import { RecentSearches } from "@/components/RecentSearches";

export type SearchFilterValues = { q: string; tipo: string; categoria: string; ano: string; ordem: string };

export const YEAR_OPTIONS = [
  { value: "", label: "Qualquer ano" },
  { value: "2020", label: "2020 em diante" },
  { value: "2010", label: "2010 a 2019" },
  { value: "2000", label: "2000 a 2009" },
  { value: "1990", label: "1990 a 1999" },
  { value: "antes", label: "Antes de 1990" },
];

const sel =
  "w-full rounded-xl border border-white/10 bg-ink-800 px-3 py-2.5 text-sm text-white outline-none focus:border-gold-500/60";

/** Busca com filtros: tipo, categoria, ano e ordem. Tudo vai no endereço (dá para compartilhar). */
export function SearchFilters({
  values,
  categories,
}: {
  values: SearchFilterValues;
  categories: Array<{ slug: string; name: string }>;
}) {
  const router = useRouter();

  function go(next: Partial<SearchFilterValues>) {
    const all = { ...values, ...next };
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(all)) if (v) qs.set(k, v);
    const s = qs.toString();
    router.push(s ? `/buscar?${s}` : "/buscar");
  }

  const active = Boolean(values.tipo || values.categoria || values.ano || values.ordem);

  return (
    <div className="mb-6 space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          go({ q });
        }}
        className="flex gap-2"
      >
        <input
          name="q"
          key={values.q}
          defaultValue={values.q}
          placeholder="Nome do filme ou série"
          aria-label="Buscar"
          maxLength={80}
          className={sel + " flex-1"}
        />
        <button className="rounded-xl bg-gradient-to-r from-gold-300 to-gold-600 px-5 text-sm font-bold text-black active:scale-95">
          Buscar
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select aria-label="Tipo" value={values.tipo} onChange={(e) => go({ tipo: e.target.value })} className={sel}>
          <option value="">Filmes, séries e animes</option>
          <option value="movie">Só filmes</option>
          <option value="series">Só séries</option>
          <option value="anime">Só animes</option>
        </select>
        <select aria-label="Categoria" value={values.categoria} onChange={(e) => go({ categoria: e.target.value })} className={sel}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Ano" value={values.ano} onChange={(e) => go({ ano: e.target.value })} className={sel}>
          {YEAR_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select aria-label="Ordenar" value={values.ordem} onChange={(e) => go({ ordem: e.target.value })} className={sel}>
          <option value="">Mais recentes</option>
          <option value="az">A a Z</option>
          <option value="ano">Ano (mais novo)</option>
        </select>
      </div>
      {active && (
        <button
          type="button"
          onClick={() => go({ tipo: "", categoria: "", ano: "", ordem: "" })}
          className="text-xs text-gold-400 hover:underline"
        >
          Limpar filtros
        </button>
      )}

      {!values.q && <RecentSearches onPick={(q) => go({ q })} />}
    </div>
  );
}
