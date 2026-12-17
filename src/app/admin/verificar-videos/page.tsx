import type { Metadata } from "next";
import { VideoChecker } from "@/components/admin/VideoChecker";
import { Card, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Verificar vídeos" };

export default function VerifyVideosPage() {
  return (
    <>
      <PageHeader title="Verificar vídeos" description="Testa todos os links de vídeo cadastrados e mostra os que não abrem, antes dos usuários reclamarem. Não altera nada." />
      <Card>
        <VideoChecker />
      </Card>
    </>
  );
}
