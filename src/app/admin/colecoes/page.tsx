import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Card, Field, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { deleteCollection, saveCollection, setTitleCollection } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Coleções" };

export default async function CollectionsPage({ searchParams }: PageProps<"/admin/colecoes">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const [{ data: cols, error }, { data: inCol }, { data: free }] = await Promise.all([
    sb.from("collections").select("id, name, sort_order").order("sort_order").order("name"),
    sb
      .from("titles")
      .select("id, title, release_year, collection_id, collection_order")
      .not("collection_id", "is", null)
      .order("collection_order")
      .limit(500),
    sb.from("titles").select("id, title, release_year").is("collection_id", null).order("title").limit(500),
  ]);

  return (
    <>
      <PageHeader title="Coleções" description="Agrupe filmes em sequência, como Vingadores 1, 2, 3 e 4. Aparecem na tela inicial como uma linha, na ordem que você definir." />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar." : null)} />
      <Card className="mb-6">
        <form action={saveCollection} className="flex flex-wrap items-end gap-3">
          <Field label="Nova coleção" className="min-w-40 flex-1">
            <input name="name" required maxLength={80} className={inputCls} placeholder="Ex.: Vingadores" />
          </Field>
          <Field label="Ordem" className="w-24">
            <input name="sort_order" type="number" defaultValue={0} className={inputCls} />
          </Field>
          <button className={btnGold}>Criar</button>
        </form>
      </Card>
      <ul className="space-y-4">
        {(cols ?? []).map((c) => {
          const items = (inCol ?? []).filter((t) => t.collection_id === c.id);
          return (
            <li key={c.id} className="rounded-2xl border border-white/10 bg-ink-900 p-3">
              <form action={saveCollection} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} required maxLength={80} aria-label="Nome" className={inputCls + " min-w-36 flex-1"} />
                <input name="sort_order" type="number" defaultValue={c.sort_order} aria-label="Ordem da coleção" className={inputCls + " !w-20"} />
                <button className={btnGhost}>Salvar</button>
              </form>

              <ul className="mt-3 space-y-2">
                {items.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-ink-800 p-2 text-sm">
                    <form action={setTitleCollection} className="flex flex-1 items-center gap-2">
                      <input type="hidden" name="title_id" value={t.id} />
                      <input type="hidden" name="collection_id" value={c.id} />
                      <span className="min-w-0 flex-1 truncate">
                        {t.title}
                        {t.release_year ? ` (${t.release_year})` : ""}
                      </span>
                      <input name="collection_order" type="number" defaultValue={t.collection_order} aria-label="Posição na coleção" className={inputCls + " !w-16"} />
                      <button className={btnGhost}>Ok</button>
                    </form>
                    <form action={setTitleCollection}>
                      <input type="hidden" name="title_id" value={t.id} />
                      <input type="hidden" name="collection_id" value="" />
                      <button className="text-xs text-red-300">Tirar</button>
                    </form>
                  </li>
                ))}
                {items.length === 0 && <li className="text-xs text-zinc-500">Nenhum filme nesta coleção ainda.</li>}
              </ul>

              <form action={setTitleCollection} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="collection_id" value={c.id} />
                <select name="title_id" required aria-label="Filme" className={inputCls + " min-w-40 flex-1"} defaultValue="">
                  <option value="" disabled>
                    Escolha um filme…
                  </option>
                  {(free ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                      {t.release_year ? ` (${t.release_year})` : ""}
                    </option>
                  ))}
                </select>
                <input name="collection_order" type="number" defaultValue={items.length + 1} aria-label="Posição" className={inputCls + " !w-16"} />
                <button className={btnGold}>Adicionar</button>
              </form>

              <form action={deleteCollection} className="mt-3">
                <input type="hidden" name="id" value={c.id} />
                <ConfirmButton message={`Excluir a coleção “${c.name}”? Os filmes continuam existindo, só saem da coleção.`} className={btnDanger}>
                  Excluir coleção
                </ConfirmButton>
              </form>
            </li>
          );
        })}
        {(cols ?? []).length === 0 && <p className="text-sm text-zinc-500">Nenhuma coleção ainda.</p>}
      </ul>
    </>
  );
}
