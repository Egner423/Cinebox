"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Crown, FileUp, Loader2 } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { formatBRL } from "@/lib/premium";
import { cn } from "@/lib/utils";
import { CopyPixButton } from "@/components/CopyPixButton";
import { PixAutoPay } from "@/components/PixAutoPay";

export type PlanOption = { id: string; name: string; days: number; price_cents: number };

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function friendly(message: string) {
  if (/pendentes|aguardando/i.test(message)) return "Você já tem pagamentos aguardando análise.";
  if (/comprovante/i.test(message)) return "Envie o comprovante antes de solicitar.";
  if (/fetch|network/i.test(message)) return "Sem conexão. Verifique sua internet e tente de novo.";
  return "Não foi possível enviar agora. Tente novamente.";
}

export function PremiumCheckout({
  userId,
  plans,
  instructions,
  pixKey,
  isPremium,
  autoPix = false,
}: {
  userId: string;
  plans: PlanOption[];
  instructions: string;
  pixKey: string;
  isPremium: boolean;
  autoPix?: boolean;
}) {
  const router = useRouter();
  const [planId, setPlanId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const plan = plans.find((p) => p.id === planId) ?? null;

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const f = e.target.files?.[0] ?? null;
    if (f && !TYPES[f.type]) {
      setError("Envie uma imagem (JPG, PNG, WEBP) ou um PDF.");
      setFile(null);
      return;
    }
    if (f && f.size > MAX_BYTES) {
      setError("O comprovante deve ter no máximo 5 MB.");
      setFile(null);
      return;
    }
    setFile(f);
  }

  async function submit() {
    if (!plan || !file) return;
    setBusy(true);
    setError(null);
    const sb = getBrowserClient();
    try {
      const path = `${userId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
      const up = await sb.storage.from("receipts").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;

      const { error: rpcError } = await sb.rpc("request_payment", {
        p_plan_id: plan.id,
        p_receipt_path: path,
        p_note: note.trim() || null,
      });
      if (rpcError) throw rpcError;

      setSent(true);
      router.refresh();
    } catch (err) {
      setError(friendly(err instanceof Error ? err.message : String((err as { message?: string }).message ?? err)));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="animate-fade-up rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <CheckCircle2 className="mx-auto mb-3 text-emerald-400" size={40} />
        <h3 className="font-display text-xl text-white">Comprovante enviado</h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">
          Seu pedido está <strong>Pendente</strong>. O Premium só é ativado depois que o administrador
          confirmar o recebimento do pagamento. Acompanhe o status no histórico abaixo.
        </p>
      </div>
    );
  }

  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {plans.map((p) => {
          const active = p.id === planId;
          const perDay = p.price_cents / p.days;
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setPlanId(p.id)}
                aria-pressed={active}
                className={cn(
                  "relative w-full rounded-2xl border p-5 text-left transition active:scale-[0.98]",
                  active
                    ? "border-gold-400 bg-gold-500/10 shadow-[0_0_0_1px_rgba(232,194,102,0.6)]"
                    : "border-white/10 bg-ink-900 hover:border-gold-500/40",
                )}
              >
                {p.days === 365 && (
                  <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-black">
                    Melhor valor
                  </span>
                )}
                <p className="font-display text-lg text-white">{p.name}</p>
                <p className="gold-text mt-2 font-display text-3xl">{formatBRL(p.price_cents)}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  {formatBRL(Math.round(perDay))} por dia
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      {plan && (
        <div className="animate-fade-up mt-6 space-y-5 rounded-2xl border border-gold-500/25 bg-ink-900 p-5">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg text-white">
              <Crown size={18} className="text-gold-400" /> Como pagar: plano de {plan.name}
            </h3>
            <p className="mt-1 text-sm text-zinc-400">
              Valor: <strong className="text-gold-300">{formatBRL(plan.price_cents)}</strong>
              {isPremium && " (o período será somado ao tempo que você ainda tem)"}
            </p>
          </div>

          {autoPix && <PixAutoPay key={plan.id} planId={plan.id} />}

          <details open={!autoPix} className="group">
            {autoPix && (
              <summary className="cursor-pointer select-none text-center text-sm text-zinc-400 hover:text-gold-300">
                Prefere pagar para a chave Pix e enviar o comprovante?
              </summary>
            )}
            <div className="mt-5 space-y-5">
          <div className="rounded-xl border border-white/10 bg-black/40 p-4">
            <p className="mb-3 text-sm text-zinc-400">
              Pague <strong className="text-gold-300">{formatBRL(plan.price_cents)}</strong> via Pix para a chave abaixo:
            </p>
            <CopyPixButton pixKey={pixKey} />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-white">Como pagar</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-zinc-300">
              <li>Copie a chave Pix.</li>
              <li>Faça o pagamento pelo aplicativo do seu banco.</li>
              <li>Salve o comprovante.</li>
              <li>Envie o comprovante pelo CINEBOX.</li>
              <li>Aguarde a análise do administrador.</li>
            </ol>
            {instructions.trim() && (
              <div className="mt-3 whitespace-pre-wrap rounded-xl border border-white/10 bg-black/40 p-4 text-sm leading-relaxed text-zinc-200">
                {instructions.trim()}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-white">Depois de pagar, envie o comprovante</p>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gold-500/40 bg-white/5 p-4 transition hover:bg-white/10">
              <FileUp className="shrink-0 text-gold-400" />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-300">
                {file ? file.name : "Toque para escolher a foto ou o PDF do comprovante"}
              </span>
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={onPick} className="sr-only" />
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Observação (opcional)"
              className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none placeholder:text-zinc-600 focus:border-gold-500/70"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={submit}
            disabled={!file || busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 py-3.5 text-base font-bold text-black transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
          >
            {busy && <Loader2 size={18} className="animate-spin" />}
            Enviar comprovante
          </button>
          <p className="text-center text-xs text-zinc-500">
            O Premium só é liberado após a administração confirmar o recebimento. Enviar o comprovante não ativa o plano.
          </p>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
