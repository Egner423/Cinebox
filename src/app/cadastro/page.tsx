import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Logo } from "@/components/Logo";
import { first } from "@/components/CatalogView";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default async function SignupPage(props: PageProps<"/cadastro">) {
  const sp = await props.searchParams;
  const next = safeNext(first(sp.next));
  if (await getCurrentUser()) redirect(next);

  return (
    <main className="grid min-h-[100svh] place-items-center px-4 py-24">
      <div className="animate-fade-up w-full max-w-md rounded-3xl border border-gold-500/20 bg-ink-900/80 p-6 shadow-2xl shadow-black sm:p-8">
        <div className="mb-6 text-center">
          <Logo className="text-2xl" />
          <h1 className="mt-4 font-display text-xl text-white">Crie sua conta</h1>
          <p className="mt-1 text-sm text-zinc-500">Salve sua lista e seu histórico em qualquer aparelho.</p>
        </div>
        <AuthForm mode="signup" next={next} />
      </div>
    </main>
  );
}
