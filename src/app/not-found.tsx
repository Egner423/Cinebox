import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[75svh] place-items-center px-6 pt-16 text-center">
      <div className="animate-fade-up">
        <p className="gold-text font-display text-7xl">404</p>
        <h1 className="mt-3 font-display text-2xl text-white">Cena não encontrada</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">
          A página que você procura não existe ou foi removida do catálogo.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
        >
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
