import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

function href(basePath: string, params: Record<string, string | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** Navegação "Anterior / Próxima" por link (funciona sem JavaScript e com cache). */
export function Pager({
  basePath,
  params = {},
  page,
  hasMore,
  pageSize,
}: {
  basePath: string;
  params?: Record<string, string | undefined>;
  page: number;
  hasMore: boolean;
  pageSize: number;
}) {
  if (page <= 1 && !hasMore) return null;
  return (
    <nav aria-label="Paginação" className="mt-10 flex items-center justify-center gap-3">
      {page > 1 && (
        <PageLink href={href(basePath, { ...params, pagina: page > 2 ? String(page - 1) : undefined })}>
          <ChevronLeft size={16} /> Anterior
        </PageLink>
      )}
      <span className="text-xs text-zinc-500">
        Página {page} · {pageSize} por página
      </span>
      {hasMore && (
        <PageLink href={href(basePath, { ...params, pagina: String(page + 1) })}>
          Próxima <ChevronRight size={16} />
        </PageLink>
      )}
    </nav>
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
