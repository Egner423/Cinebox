"use client";

import { RecentSearches } from "@/components/RecentSearches";
import { addSearch } from "@/lib/search-history";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { AuthMenu } from "@/components/AuthMenu";
import { NewsBell } from "@/components/NewsBell";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Início" },
  { href: "/filmes", label: "Filmes" },
  { href: "/series", label: "Séries" },
  { href: "/animes", label: "Animes" },
  { href: "/colecoes", label: "Coleções" },
  { href: "/minha-lista", label: "Minha Lista" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [tv, setTv] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setTv(document.documentElement.hasAttribute("data-tv")), 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // O player ocupa a tela inteira: sem cabeçalho.
  if (pathname.startsWith("/assistir")) return null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    addSearch(q);
    router.push(`/buscar?q=${encodeURIComponent(q)}`);
  }

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        scrolled || searchOpen
          ? "bg-ink-950/90 shadow-[0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-md"
          : "bg-gradient-to-b from-black/80 to-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-6 px-4 sm:px-6 lg:px-10">
        {/* Na TV o logo não recebe foco do controle (é só enfeite). */}
        <span inert={tv}>
          <Logo />
        </span>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm transition",
                  active ? "bg-white/10 text-gold-300" : "text-zinc-300 hover:text-white",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <form onSubmit={submit} className="hidden items-center md:flex">
            <label className="relative">
              <span className="sr-only">Buscar filmes e séries</span>
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar"
                className="w-44 rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm outline-none transition focus:w-64 focus:border-gold-500/60 focus:bg-white/10"
              />
            </label>
          </form>
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={searchOpen ? "Fechar busca" : "Abrir busca"}
            className="grid h-9 w-9 place-items-center rounded-full text-zinc-200 transition hover:bg-white/10 md:hidden"
          >
            {searchOpen ? <X size={20} /> : <Search size={20} />}
          </button>
          <NewsBell />
          <AuthMenu />
        </div>
      </div>

      {searchOpen && (
        <form onSubmit={submit} className="animate-fade-in px-4 pb-3 md:hidden">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar filmes e séries"
            className="w-full rounded-full border border-gold-500/40 bg-white/10 px-4 py-2.5 text-sm outline-none placeholder:text-zinc-500"
          />
          {!query && (
            <RecentSearches
              className="mt-3"
              onPick={(q) => {
                setSearchOpen(false);
                addSearch(q);
                router.push(`/buscar?q=${encodeURIComponent(q)}`);
              }}
            />
          )}
        </form>
      )}
    </header>
  );
}
