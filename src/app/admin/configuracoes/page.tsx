import type { Metadata } from "next";
import { createServerSupabase } from "@/lib/supabase/server";
import { first } from "@/components/CatalogView";
import { Card, Field, Flash, PageHeader, btnGold, inputCls } from "@/components/admin/ui";
import { saveSettings } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/configuracoes">) {
  const sp = await searchParams;
  const sb = await createServerSupabase();
  const { data } = await sb.from("app_settings").select("key, value");
  const v = (k: string) => data?.find((r) => r.key === k)?.value ?? "";

  return (
    <>
      <PageHeader title="Configurações" description="Textos do app e instruções de pagamento." />
      <Flash ok={first(sp.ok)} error={first(sp.erro)} />
      <form action={saveSettings} className="space-y-5">
        <Card className="space-y-4">
          <Field label="Nome do app">
            <input name="app_name" defaultValue={v("app_name") || "CINEBOX"} maxLength={60} className={inputCls} />
          </Field>
          <Field label="Contato / suporte" hint="Ex.: e-mail ou WhatsApp exibido aos usuários.">
            <input name="support_contact" defaultValue={v("support_contact")} maxLength={200} className={inputCls} />
          </Field>
        </Card>
        <Card>
          <Field
            label="Instruções de pagamento"
            hint="Aparecem para o usuário depois que ele escolhe um plano (ex.: chave Pix, nome do recebedor, como enviar o comprovante). Só usuários logados veem."
          >
            <textarea name="payment_instructions" rows={8} defaultValue={v("payment_instructions")} maxLength={3000} className={inputCls} />
          </Field>
        </Card>
        <button className={btnGold}>Salvar configurações</button>
      </form>
    </>
  );
}
