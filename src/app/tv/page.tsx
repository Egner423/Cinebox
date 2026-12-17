import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { TvCodeApprove } from "@/components/TvCodeApprove";

export const metadata: Metadata = { title: "Entrar na TV", robots: { index: false } };

export default async function TvPage() {
  await requireUser("/tv");
  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-24">
      <h1 className="font-display text-2xl text-white">Entrar na TV</h1>
      <p className="mt-2 text-sm text-zinc-400">Digite o código que aparece na tela da sua TV para ela entrar na sua conta, sem digitar senha com o controle.</p>
      <div className="mt-6">
        <TvCodeApprove />
      </div>
      <p className="mt-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
        Só libere se o código estiver aparecendo na <b>sua</b> TV agora. Nunca digite um código que outra pessoa te mandou.
      </p>
    </main>
  );
}
