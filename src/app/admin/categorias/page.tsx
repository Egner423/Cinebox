import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Card, Field, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { deleteCategory, saveCategory } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categorias">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data: cats, error } = await sb.from("categories").select("id, name, sort_order").order("sort_order").order("name");

  return (
    <>
      <PageHeader title="Categorias" description="Os gêneros que aparecem nas linhas e filtros do site." />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar." : null)} />
      <Card className="mb-6">
        <form action={saveCategory} className="flex flex-wrap items-end gap-3">
          <Field label="Nova categoria" className="min-w-40 flex-1">
            <input name="name" required maxLength={60} className={inputCls} placeholder="Ex.: Ação" />
          </Field>
          <Field label="Ordem" className="w-24">
            <input name="sort_order" type="number" defaultValue={0} className={inputCls} />
          </Field>
          <button className={btnGold}>Adicionar</button>
        </form>
      </Card>
      <ul className="space-y-2">
        {(cats ?? []).map((c) => (
          <li key={c.id} className="rounded-xl border border-white/10 bg-ink-900 p-3">
            <form action={saveCategory} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <input name="name" defaultValue={c.name} required maxLength={60} aria-label="Nome" className={inputCls + " min-w-36 flex-1"} />
              <input name="sort_order" type="number" defaultValue={c.sort_order} aria-label="Ordem" className={inputCls + " !w-20"} />
              <button className={btnGhost}>Salvar</button>
            </form>
            <form action={deleteCategory} className="mt-2">
              <input type="hidden" name="id" value={c.id} />
              <ConfirmButton message={`Excluir a categoria “${c.name}”? Os títulos continuam existindo, só perdem essa categoria.`} className={btnDanger}>
                Excluir
              </ConfirmButton>
            </form>
          </li>
        ))}
        {(cats ?? []).length === 0 && <p className="text-sm text-zinc-500">Nenhuma categoria ainda.</p>}
      </ul>
    </>
  );
}
