"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Painel", exact: true },
  { href: "/admin/titulos", label: "Títulos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/pagamentos", label: "Pagamentos" },
  { href: "/admin/anuncios", label: "Anúncios" },
  { href: "/admin/avisos", label: "Avisos" },
  { href: "/admin/configuracoes", label: "Configurações" },
  { href: "/admin/historico", label: "Histórico" },
  { href: "/admin/seguranca", label: "Segurança" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="scrollbar-none -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {ITEMS.map((i) => {
        const active = i.exact ? pathname === i.href : pathname.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full border px-4 py-1.5 text-sm transition active:scale-95",
              active
                ? "border-gold-500 bg-gold-500/15 text-gold-300"
                : "border-white/10 bg-white/5 text-zinc-300 hover:text-white",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
