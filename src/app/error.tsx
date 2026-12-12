"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-[75svh] place-items-center px-6 pt-16 text-center">
      <div className="animate-fade-up">
        <TriangleAlert className="mx-auto mb-4 text-gold-500" size={40} />
        <h1 className="font-display text-2xl text-white">Algo saiu do roteiro</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">
          Não conseguimos carregar esta página agora. Verifique sua conexão e tente de novo.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-6 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 active:scale-95"
        >
          Tentar de novo
        </button>
      </div>
    </main>
  );
}
