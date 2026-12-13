import type { Metadata } from "next";
import { AdForm } from "@/components/admin/AdForm";
import { PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Novo anúncio" };

export default function NewAd() {
  return (
    <>
      <PageHeader title="Novo anúncio" />
      <AdForm
        isNew
        initial={{
          id: crypto.randomUUID(),
          title: "",
          description: "",
          media_type: "image",
          media_path: "",
          duration_seconds: 10,
          link_url: "",
          is_active: false,
          sort_order: 0,
        }}
      />
    </>
  );
}
