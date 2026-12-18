import type { Metadata } from "next";
import { SupportChat } from "@/components/SupportChat";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Suporte", robots: { index: false } };

export default async function SupportPage() {
  await requireUser("/suporte");
  return (
    <main className="mx-auto max-w-2xl px-4 pb-10 pt-24 sm:px-6">
      <h1 className="font-display text-3xl text-white">Suporte</h1>
      <p className="mt-1 mb-5 text-sm text-zinc-500">Fale com a gente. Para problemas com pagamento, informe o plano e a data.</p>
      <SupportChat />
    </main>
  );
}
