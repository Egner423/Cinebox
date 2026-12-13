import type { Metadata } from "next";
import { first } from "@/components/CatalogView";
import { Card, Field, Flash, PageHeader, btnGold, inputCls } from "@/components/admin/ui";
import { changePassword } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Segurança" };

export default async function SecurityPage({ searchParams }: PageProps<"/admin/seguranca">) {
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="Segurança" description="Troque a senha do administrador. Faça isso no primeiro acesso." />
      <Flash ok={first(sp.ok)} error={first(sp.erro)} />
      <Card>
        <form action={changePassword} className="space-y-4">
          <Field label="Senha atual">
            <input name="current" type="password" required autoComplete="current-password" className={inputCls} />
          </Field>
          <Field label="Nova senha" hint="Mínimo de 10 caracteres.">
            <input name="next" type="password" required minLength={10} autoComplete="new-password" className={inputCls} />
          </Field>
          <Field label="Repita a nova senha">
            <input name="confirm" type="password" required minLength={10} autoComplete="new-password" className={inputCls} />
          </Field>
          <button className={btnGold}>Alterar senha</button>
        </form>
      </Card>
    </>
  );
}
