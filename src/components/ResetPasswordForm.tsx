"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getRecoveryClient } from "@/lib/supabase/recovery";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-ink-800 px-4 py-3 text-base text-white placeholder-zinc-600 outline-none transition focus:border-gold-500/60 focus:ring-2 focus:ring-gold-500/20";

type Phase = "checking" | "ready" | "invalid" | "done";

export function ResetPasswordForm() {
  const client = useRef<ReturnType<typeof getRecoveryClient> | null>(null);
  const [phase, setPhase] = useState<Phase>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // O link do e-mail traz o acesso temporário na parte "#..." do endereço; o cliente lê isso sozinho.
    const sb = getRecoveryClient(true);
    client.current = sb;
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        setPhase((p) => (p === "done" ? p : "ready"));
      }
    });
    const t = window.setTimeout(() => setPhase((p) => (p === "checking" ? "invalid" : p)), 3000);
    return () => {
      window.clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setError(null);
    if (password.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("A confirmação não confere com a senha.");
    const sb = client.current;
    if (!sb) return;
    setBusy(true);
    try {
      const { error: err } = await sb.auth.updateUser({ password });
      if (err) {
        const m = err.message.toLowerCase();
        setError(
          m.includes("same") || m.includes("different")
            ? "Escolha uma senha diferente da anterior."
            : m.includes("weak") || m.includes("password")
              ? "Essa senha é fraca. Tente uma mais forte."
              : "Não foi possível trocar a senha. Peça um novo link e tente de novo.",
        );
        return;
      }
      await sb.auth.signOut();
      setPhase("done");
    } catch {
      setError("Sem conexão. Verifique a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  if (phase === "checking") {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-zinc-400">
        <Loader2 size={16} className="animate-spin" /> Verificando o link…
      </p>
    );
  }

  if (phase === "invalid") {
    return (
      <div className="space-y-4 text-center">
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          Este link não é válido ou já expirou.
        </p>
        <Link href="/esqueci-senha" className="inline-block text-sm font-medium text-gold-400 hover:underline">
          Pedir um novo link
        </Link>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto text-gold-400" size={40} />
        <p className="text-sm text-zinc-300">Senha alterada! Agora entre com a nova senha.</p>
        <Link
          href="/entrar"
          className="inline-block rounded-xl bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-8 py-3 text-sm font-bold text-black"
        >
          Entrar
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Nova senha</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Mínimo de 8 caracteres" className={inputCls} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Repita a nova senha</span>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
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
        Salvar nova senha
      </button>
    </form>
  );
}
