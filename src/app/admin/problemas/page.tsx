import type { Metadata } from "next";
import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { formatDateTime } from "@/lib/premium";
import { Badge, Card, Flash, PageHeader, btnGhost } from "@/components/admin/ui";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { resolveVideoProblem } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Problemas" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
  travando: "Travando",
  sem_audio: "Sem áudio",
  sem_imagem: "Sem imagem",
  legenda: "Legenda",
  outro: "Outro",
};

export default async function ProblemsPage({ searchParams }: PageProps<"/admin/problemas">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data, error } = await sb.rpc("admin_video_problems");
  const rows = data ?? [];

  return (
    <>
      <PageHeader
        title="Vídeos com problema"
        description="Avisos enviados pelos usuários pelo player. Os que mais pessoas reclamaram ficam no topo."
      />
      <Flash ok={first(sp.ok)} error={first(sp.erro) ?? (error ? "Não foi possível carregar os avisos." : null)} />
      <ul className="space-y-3">
        {rows.map((r) => {
          const label = r.episode_label ? `${r.title} · ${r.episode_label}` : r.title;
          const critical = r.users >= 3;
          return (
            <li key={`${r.title_id}-${r.episode_id ?? "filme"}`}>
              <Card className={critical ? "!border-red-500/40" : undefined}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{label}</p>
                    <p className="text-xs text-zinc-500">Último aviso em {formatDateTime(r.last_at)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {critical && <Badge tone="red">Urgente</Badge>}
                    <Badge tone="amber">
                      {r.users} {r.users === 1 ? "pessoa" : "pessoas"}
                    </Badge>
                  </div>
                </div>
                <p className="mt-2 text-sm text-zinc-300">{r.kinds.map((k) => KIND[k] ?? k).join(", ")}</p>
                {r.notes && r.notes.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-zinc-500">
                    {r.notes.map((n, i) => (
                      <li key={i} className="break-words">“{n}”</li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/admin/titulos/${r.title_id}${r.episode_id ? "/episodios" : ""}`} className={btnGhost}>
                    Abrir para corrigir
                  </Link>
                  <form action={resolveVideoProblem}>
                    <input type="hidden" name="title_id" value={r.title_id} />
                    <input type="hidden" name="episode_id" value={r.episode_id ?? ""} />
                    <input type="hidden" name="label" value={label} />
                    <ConfirmButton message="Marcar este problema como resolvido?" className={btnGhost}>
                      Marcar como resolvido
                    </ConfirmButton>
                  </form>
                </div>
              </Card>
            </li>
          );
        })}
        {rows.length === 0 && !error && (
          <p className="rounded-2xl border border-white/10 bg-ink-900 p-6 text-center text-sm text-zinc-400">
            Nenhum vídeo com problema no momento.
          </p>
        )}
      </ul>
    </>
  );
}
