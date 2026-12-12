import Link from "next/link";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { TitleCard } from "@/components/TitleCard";
import {
  PAGE_SIZE,
  getCatalogPage,
  getCategories,
  type CatalogQuery,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";

export function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export function parsePage(v: string | string[] | undefined) {
  const n = parseInt(first(v) ?? "1", 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), 200) : 1;
}

function href(basePath: string, params: Record<string, string | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export async function CatalogView({
  heading,
  description,
  basePath,
  query,
  showCategories = true,
}: {
  heading: string;
  description?: string;
  basePath: string;
  query: CatalogQuery;
  showCategories?: boolean;
}) {
  const [categories, { items, hasMore }] = await Promise.all([
    showCategories ? getCategories() : Promise.resolve([]),
    getCatalogPage(query),
  ]);

  const baseParams = { categoria: query.category, q: query.q };

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-8 pt-24 sm:px-6 lg:px-10">
      <header className="mb-6 animate-fade-up">
        <h1 className="font-display text-3xl text-white sm:text-4xl">{heading}</h1>
        {description && <p className="mt-2 text-sm text-zinc-400">{description}</p>}
      </header>

      {categories.length > 0 && (
        <nav aria-label="Categorias" className="scrollbar-none -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Chip href={href(basePath, { q: query.q })} active={!query.category}>
            Todos
          </Chip>
          {categories.map((c) => (
            <Chip
              key={c.id}
              href={href(basePath, { categoria: c.slug, q: query.q })}
              active={query.category === c.slug}
            >
              {c.name}
            </Chip>
          ))}
        </nav>
      )}

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-white/5 bg-ink-900 px-6 py-20 text-center">
          <SearchX className="mb-4 text-gold-600" size={36} />
          <p className="font-display text-lg text-white">Nada por aqui ainda</p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            {query.q
              ? "Nenhum título encontrado para essa busca."
              : "Quando novos títulos forem adicionados, eles aparecem aqui."}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((t, i) => (
            <li key={t.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <TitleCard title={t} priority={i < 6} />
            </li>
          ))}
        </ul>
      )}

      {(query.page > 1 || hasMore) && (
        <nav aria-label="Paginação" className="mt-10 flex items-center justify-center gap-3">
          {query.page > 1 && (
            <PageLink href={href(basePath, { ...baseParams, pagina: query.page > 2 ? String(query.page - 1) : undefined })}>
              <ChevronLeft size={16} /> Anterior
            </PageLink>
          )}
          <span className="text-xs text-zinc-500">
            Página {query.page} · {PAGE_SIZE} por página
          </span>
          {hasMore && (
            <PageLink href={href(basePath, { ...baseParams, pagina: String(query.page + 1) })}>
              Próxima <ChevronRight size={16} />
            </PageLink>
          )}
        </nav>
      )}
    </main>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-4 py-1.5 text-sm transition active:scale-95",
        active
          ? "border-gold-500 bg-gold-500/15 text-gold-300"
          : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/25 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

function PageLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-1 rounded-full border border-gold-500/40 px-4 py-2 text-sm text-gold-300 transition hover:bg-gold-500/10 active:scale-95"
    >
      {children}
    </Link>
  );
}
