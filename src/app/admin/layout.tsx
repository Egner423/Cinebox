import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/AdminNav";
import { UploadQueueProvider } from "@/components/admin/UploadQueue";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Administração", template: "%s | Admin CINEBOX" },
  robots: { index: false, follow: false },
};

/**
 * Todas as rotas /admin passam por aqui. Quem não for o administrador é redirecionado.
 * A mesma regra se repete no banco (RLS e funções), então esta checagem não é a única barreira.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-20 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <p className="font-display text-sm uppercase tracking-[0.25em] text-gold-500">Administração</p>
        <Link href="/" className="text-xs text-zinc-500 hover:text-gold-300">
          Ver o site
        </Link>
      </div>
      <AdminNav />
      <UploadQueueProvider>{children}</UploadQueueProvider>
    </div>
  );
}
