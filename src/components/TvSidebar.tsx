"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Film, Home, Layers, Sparkles, Tv, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/filmes", label: "Filmes", icon: Film },
  { href: "/series", label: "Séries", icon: Tv },
  { href: "/animes", label: "Animes", icon: Sparkles },
  { href: "/colecoes", label: "Coleções", icon: Layers },
  { href: "/minha-lista", label: "Minha lista", icon: Bookmark },
  { href: "/perfil", label: "Perfil", icon: UserRound },
];

/**
 * Menu lateral do modo TV (só aparece com html[data-tv]; no celular fica escondido).
 * Recolhido mostra só os ícones; com o foco do controle remoto abre e mostra os nomes.
 */
export function TvSidebar() {
  const pathname = usePathname();

  // Ao abrir uma tela na TV, coloca o foco no conteúdo (assim o controle remoto já "pega" de primeira).
  useEffect(() => {
    if (!document.documentElement.hasAttribute("data-tv")) return;
    const t = window.setTimeout(() => {
      const a = document.activeElement;
      if (a && a !== document.body && a.closest("nav[data-tv-menu]") === null) return;
      const first = document.querySelector<HTMLElement>("main a[href]:not([tabindex='-1']), main button:not([disabled])");
      first?.focus({ preventScroll: true });
    }, 400);
    return () => window.clearTimeout(t);
  }, [pathname]);

  if (pathname.startsWith("/assistir") || pathname.startsWith("/admin") || pathname.startsWith("/entrar")) return null;

  return (
    <nav aria-label="Menu da TV" data-tv-menu className="tv-sidebar">
      <ul>
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn("tv-side-link", active && "is-active")}>
                <Icon size={26} strokeWidth={active ? 2.4 : 1.8} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
