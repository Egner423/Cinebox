import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createServerSupabase } from "@/lib/supabase/server";
import { posterUrl } from "@/lib/images";
import { kindLabel } from "@/lib/utils";
import { first } from "@/components/CatalogView";
import { Badge, Card, Flash, PageHeader, btnGhost, btnGold } from "@/components/admin/ui";
import { publishAllReady, setPublished } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Prontos para publicar" };

export default async function ReadyToPublish({ searchParams }: PageProps<"/admin/titulos/prontos">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("titles")
    .select("id, title, kind, release_year, poster_path, tmdb_poster_path")
    .eq("is_published", false)
    .eq("has_video", true)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = data ?? [];

  return (
    <>
      <PageHeader
        title="Prontos para publicar"
        description="Rascunhos que já têm vídeo e ainda não estão no ar."
        actions={
          <Link href="/admin/titulos" className={btnGhost}>
            Todos os títulos
          </Link>
        }
      />
      <Flash ok={first(sp.ok)} error={error ? "Não foi possível carregar a lista." : null} />
      {rows.length === 0 ? (
        <Card className="text-center text-sm text-zinc-500">Nenhum rascunho com vídeo esperando. Tudo em dia! ✅</Card>
      ) : (
        <>
          <form action={publishAllReady} className="mb-4">
            <button className={btnGold + " w-full"}>Publicar tudo ({rows.length})</button>
          </form>
          <ul className="space-y-3">
            {rows.map((t) => {
              const img = posterUrl(t, "w342");
              return (
                <li key={t.id} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-900 p-3">
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                    {img && <Image src={img} alt="" fill unoptimized sizes="56px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{t.title}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge>{kindLabel(t.kind)}</Badge>
                      {t.release_year && <Badge>{t.release_year}</Badge>}
                      <Badge tone="green">Com vídeo</Badge>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Link href={`/admin/titulos/${t.id}`} className={btnGhost}>
                        Editar
                      </Link>
                      <form action={setPublished}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="value" value="true" />
                        <button className={btnGhost}>Publicar</button>
                      </form>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
