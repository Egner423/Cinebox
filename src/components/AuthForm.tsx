"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";

function translate(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar. Veja sua caixa de entrada e o spam.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (m.includes("password") && m.includes("least")) return "A senha precisa ter pelo menos 8 caracteres.";
  if (m.includes("already registered")) return "Este e-mail já está cadastrado. Tente entrar.";
  if (m.includes("invalid") && m.includes("email")) return "Digite um e-mail válido.";
  if (m.includes("fetch") || m.includes("network")) return "Sem conexão. Verifique sua internet e tente de novo.";
  return "Não foi possível concluir. Tente novamente em instantes.";
}

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-base outline-none transition placeholder:text-zinc-600 focus:border-gold-500/70 focus:bg-white/10";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const identifier = String(form.get("email") ?? "").trim();
    // Quem digita só um nome de usuário (sem @) usa o domínio interno reservado.
    const email = identifier.includes("@") ? identifier : `${identifier.toLowerCase()}@admin.cinebox.local`;
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    if (mode === "signup" && password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }

    setBusy(true);
    const sb = getBrowserClient();
    try {
      if (mode === "login") {
        const { error: err } = await sb.auth.signInWithPassword({ email, password });
        if (err) throw err;
        // Carrega a página do zero: evita a tela vazia que ficava depois do login.
        window.location.assign(next);
        return;
      }

      const { data, error: err } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name || email.split("@")[0] },
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`,
        },
      });
      if (err) throw err;
      if (data.user && data.user.identities?.length === 0) {
        setError("Este e-mail já está cadastrado. Tente entrar.");
      } else if (data.session) {
        window.location.assign(next);
      } else {
        setSentTo(email);
      }
    } catch (err) {
      setError(translate(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="animate-fade-up text-center">
        <MailCheck className="mx-auto mb-4 text-gold-400" size={44} />
        <h2 className="font-display text-xl text-white">Confirme seu e-mail</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Enviamos um link para <strong className="text-zinc-200">{sentTo}</strong>. Abra o e-mail e toque no
          link para ativar sua conta. Se não encontrar, olhe o spam.
        </p>
        <Link href="/entrar" className="mt-6 inline-block text-sm text-gold-400 hover:underline">
          Já confirmei, quero entrar
        </Link>
      </div>
    );
  }

  const isLogin = mode === "login";
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
      {!isLogin && (
        <label className="block">
          <span className="mb-1.5 block text-sm text-zinc-400">Nome</span>
          <input name="name" type="text" autoComplete="name" maxLength={60} placeholder="Como quer ser chamado" className={inputCls} />
        </label>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">{isLogin ? "E-mail ou usuário" : "E-mail"}</span>
        <input
          name="email"
          type={isLogin ? "text" : "email"}
          required
          autoComplete={isLogin ? "username" : "email"}
          inputMode={isLogin ? "text" : "email"}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder={isLogin ? "voce@email.com" : "voce@email.com"}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-zinc-400">Senha</span>
        <input
          name="password"
          type="password"
          required
          minLength={isLogin ? undefined : 8}
          autoComplete={isLogin ? "current-password" : "new-password"}
          placeholder={isLogin ? "Sua senha" : "Mínimo de 8 caracteres"}
          className={inputCls}
        />
      </label>
      {isLogin && (
        <p className="-mt-1 text-right text-sm">
          <Link href="/esqueci-senha" className="text-gold-400 hover:underline">
            Esqueci minha senha
          </Link>
        </p>
      )}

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
        {isLogin ? "Entrar" : "Criar conta"}
      </button>

      {!isLogin && (
        <p className="text-center text-xs text-zinc-500">
          Ao criar a conta, você concorda com os{" "}
          <Link href="/termos" className="text-gold-400 hover:underline">
            Termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="text-gold-400 hover:underline">
            Política de Privacidade
          </Link>
          .
        </p>
      )}

      <p className="text-center text-sm text-zinc-500">
        {isLogin ? "Ainda não tem conta? " : "Já tem conta? "}
        <Link
          href={`${isLogin ? "/cadastro" : "/entrar"}?next=${encodeURIComponent(next)}`}
          className="font-medium text-gold-400 hover:underline"
        >
          {isLogin ? "Cadastre-se" : "Entrar"}
        </Link>
      </p>
    </form>
  );
}
