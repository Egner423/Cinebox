"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Play } from "lucide-react";
import { AdPlayer, type AdData } from "@/components/AdPlayer";
import { getBrowserClient } from "@/lib/supabase/browser";

type Phase = "playing" | "verifying" | "ready" | "error";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Tela de anúncio antes do conteúdo (plano Free). Quando o anúncio termina, o servidor confere
 * o tempo no relógio dele (complete_ad). Só então a autorização é criada e o vídeo é liberado.
 */
export function AdGate({
  viewId,
  ad,
  contentTitle,
  backHref,
}: {
  viewId: string;
  ad: AdData;
  contentTitle: string;
  backHref: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("playing");

  const verify = useCallback(async () => {
    setPhase("verifying");
    const sb = getBrowserClient();
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data, error } = await sb.rpc("complete_ad", { p_view_id: viewId });
      if (error) {
        setPhase("error");
        return;
      }
      if (data?.ok) {
        setPhase("ready");
        return;
      }
      // O servidor ainda não considera o anúncio concluído: espera o tempo que ele pediu.
      await sleep(((data?.remaining_seconds ?? 1) + 0.4) * 1000);
    }
    setPhase("error");
  }, [viewId]);

  const action =
    phase === "ready" ? (
      <button
        type="button"
        onClick={() => router.refresh()}
        className="flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-8 py-3.5 text-base font-bold text-black shadow-lg shadow-gold-600/30 transition hover:brightness-110 active:scale-95"
      >
        <Play size={18} fill="currentColor" /> Continuar para o conteúdo
      </button>
    ) : phase === "verifying" ? (
      <p className="flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 size={16} className="animate-spin" /> Validando o anúncio…
      </p>
    ) : phase === "error" ? (
      <div className="text-center">
        <p role="alert" className="text-sm text-red-300">
          Não foi possível validar o anúncio. Volte e tente de novo.
        </p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-3 rounded-full border border-gold-500/50 px-5 py-2 text-sm text-gold-300"
        >
          Tentar novamente
        </button>
      </div>
    ) : null;

  return (
    <div className="flex min-h-full flex-col px-4 py-5 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/20"
        >
          <ArrowLeft size={16} /> Voltar
        </Link>
        <p className="min-w-0 truncate text-sm text-zinc-400">
          Antes de assistir: <strong className="text-zinc-200">{contentTitle}</strong>
        </p>
      </div>
      <div className="grid flex-1 place-items-center">
        <AdPlayer ad={ad} onFinished={verify} action={action} />
      </div>
      <p className="mt-4 text-center text-xs text-zinc-600">
        Assine o <Link href="/premium" className="text-gold-500 underline-offset-2 hover:underline">Premium</Link> para assistir sem anúncios.
      </p>
    </div>
  );
}
