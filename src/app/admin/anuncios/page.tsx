import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createServerSupabase } from "@/lib/supabase/server";
import { storageUrl } from "@/lib/images";
import { first } from "@/components/CatalogView";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Badge, Card, Flash, PageHeader, btnDanger, btnGhost, btnGold } from "@/components/admin/ui";
import { deleteAd, toggleAd } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Anúncios" };

export default async function AdsPage({ searchParams }: PageProps<"/admin/anuncios">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data: ads, error } = await sb.from("ads").select("*").order("sort_order").order("created_at");
  const active = (ads ?? []).filter((a) => a.is_active).length;

  return (
    <>
      <PageHeader
        title="Gerenciar anúncios"
        description="Anúncios exibidos antes do conteúdo para usuários Free."
        actions={
          <Link href="/admin/anuncios/novo" className={btnGold}>
            + Novo anúncio
          </Link>
        }
      />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar os anúncios." : null)} />
      {active === 0 && (
        <Card className="mb-4 text-sm text-amber-300">
          Nenhum anúncio ativo: usuários Free assistem sem anúncio. Ative pelo menos um para exigir anúncio.
        </Card>
      )}
      <ul className="space-y-3">
        {(ads ?? []).map((a) => (
          <li key={a.id} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-900 p-3">
            <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg bg-ink-800">
              {a.media_type === "image" ? (
                <Image src={storageUrl("ads", a.media_path)} alt="" fill unoptimized sizes="128px" className="object-cover" />
              ) : (
                <video src={storageUrl("ads", a.media_path)} muted preload="metadata" className="size-full object-cover" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{a.title}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge tone={a.is_active ? "green" : "gray"}>{a.is_active ? "Ativo" : "Inativo"}</Badge>
                <Badge>{a.media_type === "video" ? "Vídeo" : "Imagem"}</Badge>
                <Badge>{a.duration_seconds}s</Badge>
                <Badge>ordem {a.sort_order}</Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link href={`/admin/anuncios/${a.id}`} className={btnGhost}>
                  Editar / prévia
                </Link>
                <form action={toggleAd}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="value" value={String(!a.is_active)} />
                  <button className={btnGhost}>{a.is_active ? "Desativar" : "Ativar"}</button>
                </form>
                <form action={deleteAd}>
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton message="Excluir este anúncio?" className={btnDanger}>
                    Excluir
                  </ConfirmButton>
                </form>
              </div>
            </div>
          </li>
        ))}
        {(ads ?? []).length === 0 && !error && <p className="text-sm text-zinc-500">Nenhum anúncio cadastrado.</p>}
      </ul>
    </>
  );
}
