import type { Metadata } from "next";
import Link from "next/link";
import { BulkImport } from "@/components/admin/BulkImport";
import { PageHeader, btnGhost } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Importar títulos" };

// Séries com muitas temporadas fazem várias consultas ao TMDB.
export const maxDuration = 60;

export default function ImportPage() {
  const enabled = !!process.env.TMDB_ACCESS_TOKEN;
  return (
    <>
      <PageHeader
        title="Importar vários títulos"
        description="Cole uma lista de nomes. O CINEBOX busca capa, sinopse, ano e categorias no TMDB e cria os rascunhos."
        actions={
          <Link href="/admin/titulos" className={btnGhost}>
            Voltar
          </Link>
        }
      />
      {enabled ? (
        <BulkImport />
      ) : (
        <p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          A integração com o TMDB ainda não foi configurada: falta a chave <code>TMDB_ACCESS_TOKEN</code> no servidor.
        </p>
      )}
    </>
  );
}
