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
        <Card className="space-y-4">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="maintenance_on" defaultChecked={v("maintenance_on") === "true"} className="h-5 w-5 accent-amber-500" />
            Mostrar aviso de manutenção no topo do app
          </label>
          <Field label="Texto do aviso" hint="Ex.: Hoje às 22h o app pode ficar fora do ar por alguns minutos.">
            <input name="maintenance_message" defaultValue={v("maintenance_message")} maxLength={300} className={inputCls} />
          </Field>
        </Card>
        <Card className="space-y-2">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="update_required" defaultChecked={v("update_required") !== "false"} className="h-5 w-5 accent-amber-500" />
            Atualização do app obrigatória
          </label>
          <p className="text-xs text-zinc-500">
            Ligado: quando sai um APK novo, quem está com a versão antiga fica com o app bloqueado até instalar a nova. Desligue só se precisar liberar o uso temporariamente (por exemplo, se o download estiver com problema).
          </p>
        </Card>
        <Card className="space-y-4">
          <Field
            label="Chave Pix"
            hint="Cadastre somente uma chave da qual você é o titular. É esta chave que o botão “Copiar chave Pix” copia. Só usuários logados a veem e só você pode alterá-la."
          >
            <input name="pix_key" defaultValue={v("pix_key")} maxLength={140} autoComplete="off" spellCheck={false} className={inputCls} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" />
          </Field>
          <Field
            label="Instruções adicionais de pagamento (opcional)"
            hint="Aparecem abaixo dos 5 passos padrão (ex.: nome do recebedor, banco, prazo de análise). Só usuários logados veem."
          >
            <textarea name="payment_instructions" rows={8} defaultValue={v("payment_instructions")} maxLength={3000} className={inputCls} />
          </Field>
        </Card>
        <button className={btnGold}>Salvar configurações</button>
      </form>
    </>
  );
}
