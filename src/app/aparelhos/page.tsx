import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { DeviceManager } from "@/components/DeviceManager";
import { first } from "@/components/CatalogView";

export const metadata: Metadata = { title: "Meus aparelhos", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function DevicesPage({ searchParams }: PageProps<"/aparelhos">) {
  const sp = await searchParams;
  const raw = first(sp.next) ?? "/perfil";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/perfil";
  await requireUser(`/aparelhos?next=${encodeURIComponent(next)}`);
  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-24 sm:px-6">
      <h1 className="font-display text-3xl text-white">Meus aparelhos</h1>
      <p className="mt-1 text-sm text-zinc-500">Cada conta pode ser usada em até 2 aparelhos.</p>
      <div className="mt-6">
        <DeviceManager next={next} forced={first(sp.limite) === "1"} />
      </div>
    </main>
  );
}
