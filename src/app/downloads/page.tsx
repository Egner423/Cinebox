import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { DownloadsList } from "@/components/DownloadsList";

export const metadata: Metadata = { title: "Meus downloads", robots: { index: false } };

export default async function DownloadsPage() {
  await requireUser("/downloads");
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-3xl text-white">Meus downloads</h1>
      <p className="mt-2 text-sm text-zinc-400">
        Assista sem internet. Os vídeos ficam guardados com segurança dentro do app e só tocam nele.
      </p>
      <DownloadsList />
    </main>
  );
}
