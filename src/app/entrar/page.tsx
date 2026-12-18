import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { TvCodeLogin } from "@/components/TvCodeLogin";
import { Logo } from "@/components/Logo";
import { first } from "@/components/CatalogView";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function LoginPage(props: PageProps<"/entrar">) {
  const sp = await props.searchParams;
  const next = safeNext(first(sp.next));
  if (await getCurrentUser()) redirect(next);

  return (
    <main className="grid min-h-[100svh] place-items-center px-4 py-24">
      <div className="animate-fade-up w-full max-w-md rounded-3xl border border-gold-500/20 bg-ink-900/80 p-6 shadow-2xl shadow-black sm:p-8">
        <div className="mb-6 text-center">
          <Logo className="text-2xl" />
          <h1 className="mt-4 font-display text-xl text-white">Bem-vindo de volta</h1>
          <p className="mt-1 text-sm text-zinc-500">Entre para ver sua lista e continuar de onde parou.</p>
          {first(sp.removido) === "1" && (
            <p role="alert" className="mt-4 rounded-lg border border-gold-500/30 bg-gold-500/10 px-3 py-2 text-sm text-gold-200">
              Este aparelho foi removido da conta. Para voltar, entre de novo com seu usuário e senha.
            </p>
          )}
          {first(sp.erro) === "confirmacao" && (
            <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              O link de confirmação expirou ou já foi usado. Entre com seu e-mail e senha.
            </p>
          )}
        </div>
        <TvCodeLogin next={next} siteHost={(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "") || "cinebox-oficial.vercel.app"} />
        <AuthForm mode="login" next={next} />
      </div>
    </main>
  );
}
