import { Logo } from "@/components/Logo";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-white/5 px-4 py-10 text-center text-xs text-zinc-500 sm:px-6">
      <Logo className="text-base" />
      <p className="mx-auto mt-4 max-w-xl leading-relaxed">
        Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
        Sinopses e imagens de catálogo podem vir de{" "}
        <a
          href="https://www.themoviedb.org"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold-400 underline-offset-2 hover:underline"
        >
          themoviedb.org
        </a>
        .
      </p>
      <p className="mt-3">
        <a href="/baixar" className="text-gold-400 underline-offset-2 hover:underline">
          Baixar o app (celular e TV)
        </a>
      </p>
      <p className="mt-3 space-x-3">
        <a href="/termos" className="text-gold-400 underline-offset-2 hover:underline">
          Termos de uso
        </a>
        <a href="/privacidade" className="text-gold-400 underline-offset-2 hover:underline">
          Privacidade
        </a>
      </p>
      <p className="mt-3">© {new Date().getFullYear()} CINEBOX</p>
    </footer>
  );
}
