import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { Badge, Card, Field, Flash, PageHeader, btnDanger, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { deleteAnnouncement, saveAnnouncement, toggleAnnouncement } from "@/app/admin/actions";
import { formatDateTime } from "@/lib/premium";

export const metadata: Metadata = { title: "Avisos" };

export default async function AnnouncementsAdminPage({ searchParams }: PageProps<"/admin/avisos">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("announcements")
    .select("id, title, body, is_active, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <PageHeader title="Avisos e novidades" description="Mensagens que aparecem para todos os usuários, na página Novidades (com um ponto no sino)." />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar." : null)} />
      <Card className="mb-6">
        <form action={saveAnnouncement} className="space-y-3">
          <Field label="Título">
            <input name="title" required maxLength={120} className={inputCls} placeholder="Ex.: Novos filmes chegaram!" />
          </Field>
          <Field label="Texto" hint="Opcional. Até 2000 letras.">
            <textarea name="body" rows={4} maxLength={2000} className={inputCls} />
          </Field>
          <button className={btnGold}>Publicar aviso</button>
        </form>
      </Card>
      <ul className="space-y-3">
        {(data ?? []).map((a) => (
          <li key={a.id}>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold">{a.title}</p>
                <Badge tone={a.is_active ? "green" : "gray"}>{a.is_active ? "Visível" : "Escondido"}</Badge>
              </div>
              <p className="mt-1 text-xs text-zinc-500">{formatDateTime(a.created_at)}</p>
              {a.body && <p className="mt-2 whitespace-pre-line text-sm text-zinc-300">{a.body}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={toggleAnnouncement}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="active" value={String(!a.is_active)} />
                  <button className={btnGhost}>{a.is_active ? "Esconder" : "Mostrar de novo"}</button>
                </form>
                <form action={deleteAnnouncement}>
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton message="Excluir este aviso para sempre?" className={btnDanger}>
                    Excluir
                  </ConfirmButton>
                </form>
              </div>
            </Card>
          </li>
        ))}
        {(data ?? []).length === 0 && !error && <p className="text-sm text-zinc-500">Nenhum aviso ainda.</p>}
      </ul>
    </>
  );
}
