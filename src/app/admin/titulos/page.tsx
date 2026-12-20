import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { createServerSupabase } from "@/lib/supabase/server";
import { posterUrl } from "@/lib/images";
import { kindLabel } from "@/lib/utils";
import { first, parsePage } from "@/components/CatalogView";
import { Pager } from "@/components/Pager";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Badge, Card, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { deleteTitle, setPublished } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Títulos" };
const PAGE_SIZE = 20;

export default async function AdminTitles({ searchParams }: PageProps<"/admin/titulos">) {
  const sp = await searchParams;
  const page = parsePage(sp.pagina);
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  const kind = first(sp.tipo);
  const sb = await createServerSupabase();

  let query = sb
    .from("titles")
    .select("id, title, kind, release_year, is_published, is_featured, is_anime, has_video, poster_path, tmdb_poster_path")
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE); // +1 para saber se há próxima
  if (q) query = query.ilike("title", `%${q.replace(/[%_,()]/g, " ")}%`);
  if (kind === "anime") query = query.eq("is_anime", true);
  else if (kind === "movie" || kind === "series") query = query.eq("kind", kind).eq("is_anime", false);
  const { data, error } = await query;
  const rows = (data ?? []).slice(0, PAGE_SIZE);
  const hasMore = (data?.length ?? 0) > PAGE_SIZE;
  const { data: reactionRows } = await sb.rpc("admin_reaction_stats");
  const reactions = new Map((reactionRows ?? []).map((r) => [r.title_id, r]));

  return (
    <>
      <PageHeader
        title="Títulos"
        description="Filmes e séries do catálogo."
        actions={
          <div className="flex gap-2">
            <Link href="/admin/titulos/prontos" className={btnGhost}>
              Prontos
            </Link>
            <Link href="/admin/titulos/importar" className={btnGhost}>
              Importar vários
            </Link>
            <Link href="/admin/titulos/novo" className={btnGold}>
              + Novo título
            </Link>
          </div>
        }
      />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar os títulos." : null)} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nome…" className={inputCls} aria-label="Buscar" />
        <select name="tipo" defaultValue={kind ?? ""} className={inputCls + " !w-auto"} aria-label="Tipo">
          <option value="">Todos</option>
          <option value="movie">Filmes</option>
          <option value="series">Séries</option>
          <option value="anime">Animes</option>
        </select>
        <button className={btnGhost}>Filtrar</button>
      </form>

      {rows.length === 0 ? (
        <Card className="text-center text-sm text-zinc-500">
          Nenhum título {q ? "encontrado" : "cadastrado ainda"}. Toque em “Novo título” para começar.
        </Card>
      ) : (
        <ul className="space-y-3">
          {rows.map((t) => {
            const img = posterUrl(t, "w342");
            return (
              <li key={t.id} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-900 p-3">
                <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                  {img && <Image src={img} alt="" fill unoptimized sizes="64px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.title}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge>{kindLabel(t.kind)}</Badge>
                    {t.release_year && <Badge>{t.release_year}</Badge>}
                    <Badge tone={t.is_published ? "green" : "amber"}>{t.is_published ? "Publicado" : "Rascunho"}</Badge>
                    {t.is_anime && <Badge tone="gold">Anime</Badge>}
                    {t.is_featured && <Badge tone="gold">Destaque</Badge>}
                    {reactions.has(t.id) && (
                      <Badge>
                        👍 {reactions.get(t.id)!.likes} · 👎 {reactions.get(t.id)!.dislikes}
                      </Badge>
                    )}
                    <Badge tone={t.has_video ? "green" : "gray"}>{t.has_video ? "Com vídeo" : "Sem vídeo"}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link href={`/admin/titulos/${t.id}`} className={btnGhost}>
                      Editar
                    </Link>
                    {t.kind === "series" && (
                      <Link href={`/admin/titulos/${t.id}/episodios`} className={btnGhost}>
                        Episódios
                      </Link>
                    )}
                    <form action={setPublished}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="value" value={String(!t.is_published)} />
                      <button className={btnGhost}>{t.is_published ? "Despublicar" : "Publicar"}</button>
                    </form>
                    <form action={deleteTitle}>
                      <input type="hidden" name="id" value={t.id} />
                      <ConfirmButton message={`Excluir “${t.title}” para sempre? Isso apaga também episódios e imagens.`} className={btnDanger}>
                        Excluir
                      </ConfirmButton>
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager basePath="/admin/titulos" params={{ q: q || undefined, tipo: kind }} page={page} hasMore={hasMore} pageSize={PAGE_SIZE} />
    </>
  );
}
