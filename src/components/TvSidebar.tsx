"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Film, Home, Layers, Sparkles, Tv, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { moveFocus } from "@/lib/tv";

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
  const navRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  // O menu só entra no foco quando a pessoa aperta "esquerda" no canto esquerdo do conteúdo.
  // Fechado, ele fica "inerte": o controle remoto não pula para ele sem querer.
  useEffect(() => {
    if (!document.documentElement.hasAttribute("data-tv")) return;
    const onKey = (e: KeyboardEvent) => {
      const nav = navRef.current;
      if (!nav) return;
      const cur = document.activeElement as HTMLElement | null;
      if (open) {
        const links = Array.from(nav.querySelectorAll<HTMLElement>("a"));
        const i = cur ? links.indexOf(cur) : -1;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const n = e.key === "ArrowDown" ? Math.min(links.length - 1, i + 1) : Math.max(0, i - 1);
          links[n]?.focus();
        } else if (e.key === "ArrowRight" || e.key === "Escape") {
          e.preventDefault();
          setOpen(false);
          window.setTimeout(() => {
            document.querySelector<HTMLElement>("main a[href]:not([tabindex='-1']), main button:not([disabled])")?.focus();
          }, 0);
        }
        return;
      }
      const dir = e.key === "ArrowLeft" ? "left" : e.key === "ArrowUp" ? "up" : e.key === "ArrowDown" ? "down" : null;
      if (!dir) return;
      const main = document.querySelector("main") as HTMLElement | null;
      if (!main || !cur || !main.contains(cur)) return;
      // Dentro do conteúdo, cima/baixo/esquerda andam só entre os títulos (nunca pulam para o logo ou o menu).
      if (moveFocus(main, dir)) {
        e.preventDefault();
        return;
      }
      if (dir !== "left") return; // sem nada acima/abaixo: deixa o comportamento normal (ex.: ir para a busca)
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const nav = navRef.current;
    const t = window.setTimeout(() => {
      nav?.querySelector<HTMLElement>("a.is-active, a")?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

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
    <nav ref={navRef} aria-label="Menu da TV" data-tv-menu className="tv-sidebar" inert={!open} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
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
