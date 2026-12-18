"use server";

import { parseAvatar } from "@/lib/avatars";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export async function updateDisplayName(formData: FormData) {
  const user = await requireUser("/perfil");
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  if (name.length < 2) redirect("/perfil?erro=nome");

  const sb = await createServerSupabase();
  const { error } = await sb.from("profiles").update({ display_name: name }).eq("id", user.id);
  if (error) redirect("/perfil?erro=salvar");
  await sb.auth.updateUser({ data: { display_name: name } });

  revalidatePath("/perfil");
  redirect("/perfil?salvo=nome");
}

export async function updateAvatar(formData: FormData) {
  const user = await requireUser("/perfil");
  const parsed = parseAvatar(String(formData.get("avatar") ?? ""));
  if (!parsed) redirect("/perfil?erro=salvar");
  const sb = await createServerSupabase();
  const { error } = await sb.from("profiles").update({ avatar: `${parsed.icon}-${parsed.color}` }).eq("id", user.id);
  if (error) redirect("/perfil?erro=salvar");
  revalidatePath("/perfil");
  redirect("/perfil?salvo=avatar");
}

export async function setRankingOptIn(formData: FormData) {
  const user = await requireUser("/ranking");
  const on = String(formData.get("on") ?? "") === "1";
  const sb = await createServerSupabase();
  await sb.from("profiles").update({ ranking_opt_in: on }).eq("id", user.id);
  revalidatePath("/ranking");
  redirect("/ranking");
}

export async function removeFromHistory(formData: FormData) {
  const user = await requireUser("/continuar");
  const titleId = String(formData.get("titleId") ?? "");
  if (!titleId) return;
  const sb = await createServerSupabase();
  await sb.from("watch_history").delete().eq("user_id", user.id).eq("title_id", titleId);
  revalidatePath("/continuar");
}

export async function clearHistory() {
  const user = await requireUser("/perfil");
  const sb = await createServerSupabase();
  await sb.from("watch_history").delete().eq("user_id", user.id);
  revalidatePath("/continuar");
  redirect("/perfil?salvo=historico");
}
