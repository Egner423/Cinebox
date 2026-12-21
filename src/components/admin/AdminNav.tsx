"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Painel", exact: true },
  { href: "/admin/titulos", label: "Títulos" },
  { href: "/admin/titulos/prontos", label: "Prontos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/colecoes", label: "Coleções" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/pagamentos", label: "Pagamentos" },
  { href: "/admin/ganhos", label: "Ganhos" },
  { href: "/admin/sorteio", label: "Sorteio" },
  { href: "/admin/suporte", label: "Suporte", support: true },
  { href: "/admin/problemas", label: "Problemas", badge: true },
  { href: "/admin/verificar-videos", label: "Verificar vídeos" },
  { href: "/admin/anuncios", label: "Anúncios" },
  { href: "/admin/avisos", label: "Avisos" },
  { href: "/admin/configuracoes", label: "Configurações" },
  { href: "/admin/historico", label: "Histórico" },
  { href: "/admin/seguranca", label: "Segurança" },
];

export function AdminNav({ problems = 0, support = 0 }: { problems?: number; support?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração" className="scrollbar-none -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {ITEMS.map((i) => {
        const active = i.exact ? pathname === i.href : pathname.startsWith(i.href) && !(i.href === "/admin/titulos" && pathname.startsWith("/admin/titulos/prontos"));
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
            {"support" in i && i.support && support > 0 && (
              <span className="ml-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{support}</span>
            )}
            {"badge" in i && i.badge && problems > 0 && (
              <span className="ml-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{problems}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
