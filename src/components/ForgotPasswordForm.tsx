"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getRecoveryClient } from "@/lib/supabase/recovery";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-ink-800 px-4 py-3 text-base text-white placeholder-zinc-600 outline-none transition focus:border-gold-500/60 focus:ring-2 focus:ring-gold-500/20";

export function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setError(null);
    if (!email.includes("@")) {
      setError("Digite o e-mail que você usou para criar a conta.");
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await getRecoveryClient(false).auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (err) {
        const m = err.message.toLowerCase();
        if (err.status === 429 || m.includes("rate") || m.includes("seconds")) {
          setError("Muitos pedidos agora. Espere alguns minutos e tente de novo.");
        } else {
          setError("Não foi possível enviar o e-mail agora. Tente de novo em instantes.");
        }
        return;
      }
      setSentTo(email);
    } catch {
      setError("Sem conexão. Verifique a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto text-gold-400" size={40} />
        <p className="text-sm leading-relaxed text-zinc-300">
          Se existir uma conta com <strong className="text-white">{sentTo}</strong>, enviamos um link para criar uma nova senha.
          Confira a caixa de entrada e o spam. O link vale por pouco tempo.
        </p>
        <Link href="/entrar" className="inline-block text-sm font-medium text-gold-400 hover:underline">
          Voltar para entrar
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">E-mail da conta</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="voce@email.com"
          className={inputCls}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 py-3.5 text-base font-bold text-black shadow-lg shadow-gold-600/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
      >
        {busy && <Loader2 size={18} className="animate-spin" />}
        Enviar link
      </button>
      <p className="text-center text-sm text-zinc-500">
        <Link href="/entrar" className="font-medium text-gold-400 hover:underline">
          Voltar para entrar
        </Link>
      </p>
    </form>
  );
}
