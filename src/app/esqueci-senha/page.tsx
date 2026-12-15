import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Esqueci minha senha", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <main className="grid min-h-[100svh] place-items-center px-4 py-24">
      <div className="animate-fade-up w-full max-w-md rounded-3xl border border-gold-500/20 bg-ink-900/80 p-6 shadow-2xl shadow-black sm:p-8">
        <div className="mb-6 text-center">
          <Logo className="text-2xl" />
          <h1 className="mt-4 font-display text-xl text-white">Esqueci minha senha</h1>
          <p className="mt-1 text-sm text-zinc-500">Digite seu e-mail e enviaremos um link para criar uma nova senha.</p>
        </div>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
