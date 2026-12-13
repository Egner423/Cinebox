import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { AdForm } from "@/components/admin/AdForm";
import { PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Editar anúncio" };

export default async function EditAd({ params }: PageProps<"/admin/anuncios/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createServerSupabase();
  const { data: a } = await sb.from("ads").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  return (
    <>
      <PageHeader title={a.title} />
      <AdForm
        isNew={false}
        initial={{
          id: a.id,
          title: a.title,
          description: a.description ?? "",
          media_type: a.media_type,
          media_path: a.media_path,
          duration_seconds: a.duration_seconds,
          link_url: a.link_url ?? "",
          is_active: a.is_active,
          sort_order: a.sort_order,
        }}
      />
    </>
  );
}
