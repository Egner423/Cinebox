"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, QrCode } from "lucide-react";
import { formatBRL } from "@/lib/premium";
import { CopyPixButton } from "@/components/CopyPixButton";

type Charge = { chargeId: string; amountCents: number; qrCode: string; qrBase64: string; expiresAt: string };
type Phase = "idle" | "creating" | "waiting" | "paid" | "expired";

/** Pix automático: gera o QR Code, espera o pagamento e libera o Premium sozinho. */
export function PixAutoPay({ planId }: { planId: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [charge, setCharge] = useState<Charge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const chargeRef = useRef<Charge | null>(null);

  const create = useCallback(async () => {
    setPhase("creating");
    setError(null);
    try {
      const res = await fetch("/api/pix/criar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json()) as Partial<Charge> & { error?: string };
      if (!res.ok || !data.chargeId || !data.qrCode) {
        setError(data.error ?? "Não foi possível gerar o Pix agora.");
        setPhase("idle");
        return;
      }
      const c = data as Charge;
      chargeRef.current = c;
      setCharge(c);
      setPhase("waiting");
    } catch {
      setError("Sem conexão. Verifique sua internet e tente de novo.");
      setPhase("idle");
    }
  }, [planId]);

  // Enquanto espera: confere o pagamento a cada 5 s e atualiza a contagem regressiva.
  useEffect(() => {
    if (phase !== "waiting") return;
    let stopped = false;
    const tick = window.setInterval(() => {
      const c = chargeRef.current;
      if (c) setLeft(Math.max(0, Math.floor((new Date(c.expiresAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    const poll = async () => {
      const c = chargeRef.current;
      if (!c || stopped || document.hidden) return;
      try {
        const res = await fetch("/api/pix/verificar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chargeId: c.chargeId }),
        });
        const data = (await res.json()) as { status?: string };
        if (stopped) return;
        if (data.status === "paid") {
          setPhase("paid");
          router.refresh();
        } else if (data.status === "expired") {
          setPhase("expired");
        }
      } catch {
        /* tenta de novo no próximo ciclo */
      }
    };
    const first = window.setTimeout(() => void poll(), 0);
    const iv = window.setInterval(() => void poll(), 5000);
    return () => {
      stopped = true;
      window.clearTimeout(first);
      window.clearInterval(iv);
      window.clearInterval(tick);
    };
  }, [phase, router]);

  if (phase === "paid") {
    return (
      <div className="animate-fade-up rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <CheckCircle2 className="mx-auto mb-3 text-emerald-400" size={40} />
        <h3 className="font-display text-xl text-white">Pagamento confirmado!</h3>
        <p className="mt-2 text-sm text-zinc-300">Seu Premium já está ativo. Aproveite o CINEBOX sem anúncios.</p>
      </div>
    );
  }

  if (phase === "waiting" && charge) {
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    return (
      <div className="space-y-4 rounded-xl border border-white/10 bg-black/40 p-4 text-center">
        <p className="text-sm text-zinc-400">
          Pague <strong className="text-gold-300">{formatBRL(charge.amountCents)}</strong> pelo Pix. A confirmação é automática.
        </p>
        {charge.qrBase64 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:image/png;base64,${charge.qrBase64}`}
            alt="QR Code do Pix"
            width={208}
            height={208}
            className="mx-auto h-52 w-52 rounded-xl bg-white p-2"
          />
        )}
        <p className="text-xs text-zinc-500">Ou use o Pix copia e cola:</p>
        <CopyPixButton pixKey={charge.qrCode} />
        <p role="status" className="flex items-center justify-center gap-2 text-sm text-zinc-300">
          <Loader2 size={16} className="animate-spin text-gold-400" />
          Aguardando o pagamento… expira em {mm}:{ss}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {phase === "expired" && (
        <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          Esse Pix expirou. Gere um novo para pagar.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void create()}
        disabled={phase === "creating"}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 py-3.5 text-base font-bold text-black transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
      >
        {phase === "creating" ? <Loader2 size={18} className="animate-spin" /> : <QrCode size={18} />}
        {phase === "expired" ? "Gerar novo Pix" : "Pagar com Pix (liberação automática)"}
      </button>
    </div>
  );
}
