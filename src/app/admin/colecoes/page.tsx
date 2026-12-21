import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Card, Field, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { createSagaCollection, deleteCollection, saveCollection, setTitleCollection } from "@/app/admin/actions";
import { getMovieSaga } from "@/lib/tmdb";
import Link from "next/link";

export const maxDuration = 60;

const MIN_YEAR = 1990;

type Saga = { name: string; titles: { id: string; title: string; year: number | null }[] };

/** Procura, no TMDB, as sagas dos filmes que já estão no app (só filmes de 1990 em diante, ainda sem coleção). */
async function findSagas(): Promise<Saga[] | "sem-token"> {
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (!token) return "sem-token";
  const sb = await createServerSupabase();
  const { data } = await sb
    .from("titles")
    .select("id, title, release_year, tmdb_id")
    .eq("kind", "movie")
    .is("collection_id", null)
    .not("tmdb_id", "is", null)
    .gte("release_year", MIN_YEAR)
    .limit(200);
  const list = data ?? [];
  const sagas = new Map<number, Saga>();
  for (let i = 0; i < list.length; i += 8) {
    const batch = list.slice(i, i + 8);
    const found = await Promise.all(batch.map((t) => getMovieSaga(token, t.tmdb_id as number)));
    found.forEach((s, k) => {
      if (!s) return;
      const cur = sagas.get(s.id) ?? { name: s.name, titles: [] };
      cur.titles.push({ id: batch[k].id, title: batch[k].title, year: batch[k].release_year });
      sagas.set(s.id, cur);
    });
  }
  return [...sagas.values()].filter((s) => s.titles.length >= 2);
}

export const metadata: Metadata = { title: "Coleções" };

export default async function CollectionsPage({ searchParams }: PageProps<"/admin/colecoes">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const sagas = first(sp.sagas) ? await findSagas() : null;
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
        <p className="text-sm text-zinc-300">Sagas automáticas: o app procura no TMDB os filmes seus (de {MIN_YEAR} em diante) que fazem parte da mesma saga e sugere a coleção.</p>
        <Link href="/admin/colecoes?sagas=1" className={`${btnGold} mt-3 inline-block`}>
          Procurar sagas nos meus filmes
        </Link>
        {sagas === "sem-token" && <p className="mt-3 text-sm text-red-300">O TMDB não está configurado.</p>}
        {Array.isArray(sagas) && sagas.length === 0 && (
          <p className="mt-3 text-sm text-zinc-400">Nenhuma saga nova encontrada (precisa de pelo menos 2 filmes da mesma saga no app).</p>
        )}
        {Array.isArray(sagas) && sagas.length > 0 && (
          <ul className="mt-4 space-y-3">
            {sagas.map((sg) => (
              <li key={sg.name} className="rounded-xl border border-gold-500/30 bg-ink-800 p-3">
                <p className="font-semibold text-gold-300">{sg.name}</p>
                <p className="mt-1 text-xs text-zinc-400">
                  {[...sg.titles].sort((a, b) => (a.year ?? 0) - (b.year ?? 0)).map((t) => `${t.title}${t.year ? ` (${t.year})` : ""}`).join(" · ")}
                </p>
                <form action={createSagaCollection} className="mt-2">
                  <input type="hidden" name="name" value={sg.name} />
                  <input type="hidden" name="title_ids" value={sg.titles.map((t) => t.id).join(",")} />
                  <button className={btnGold}>Criar coleção “{sg.name}”</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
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
