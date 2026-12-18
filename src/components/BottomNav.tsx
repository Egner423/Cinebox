"use client";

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
  { href: "/minha-lista", label: "Lista", icon: Bookmark },
  { href: "/perfil", label: "Perfil", icon: UserRound },
];

/** Navegação fixa na parte de baixo, pensada para o polegar no celular. */
export function BottomNav() {
  const pathname = usePathname();
  if (pathname.startsWith("/assistir") || pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-7">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] transition active:scale-95",
                  active ? "text-gold-300" : "text-zinc-500 hover:text-zinc-300",
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
