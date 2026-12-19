"use server";

import { isValidCover, parseAvatarValue } from "@/lib/avatars";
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

async function removeOldPhoto(sb: Awaited<ReturnType<typeof createServerSupabase>>, old: string | null | undefined, userId: string) {
  if (!old?.startsWith("photo:")) return;
  const path = old.slice(6);
  if (path.startsWith(`${userId}/`)) await sb.storage.from("profile-media").remove([path]);
}

export async function updateAvatar(formData: FormData) {
  const user = await requireUser("/perfil");
  const raw = String(formData.get("avatar") ?? "");
  const parsed = parseAvatarValue(raw);
  if (!parsed) redirect("/perfil?erro=salvar");
  if (parsed.kind === "photo" && !parsed.path.startsWith(`${user.id}/`)) redirect("/perfil?erro=salvar");
  const value = parsed.kind === "icon" ? `${parsed.icon}-${parsed.color}` : parsed.kind === "art" ? `art:${parsed.id}` : `photo:${parsed.path}`;
  const sb = await createServerSupabase();
  const { data: before } = await sb.from("profiles").select("avatar").eq("id", user.id).maybeSingle();
  const { error } = await sb.from("profiles").update({ avatar: value }).eq("id", user.id);
  if (error) redirect("/perfil?erro=salvar");
  if (before?.avatar !== value) await removeOldPhoto(sb, before?.avatar, user.id);
  revalidatePath("/perfil");
  redirect("/perfil?salvo=avatar");
}

export async function updateCover(formData: FormData) {
  const user = await requireUser("/perfil");
  const value = String(formData.get("cover") ?? "");
  if (!isValidCover(value)) redirect("/perfil?erro=salvar");
  if (value.startsWith("photo:") && !value.slice(6).startsWith(`${user.id}/`)) redirect("/perfil?erro=salvar");
  const sb = await createServerSupabase();
  const { data: before } = await sb.from("profiles").select("cover").eq("id", user.id).maybeSingle();
  const { error } = await sb.from("profiles").update({ cover: value }).eq("id", user.id);
  if (error) redirect("/perfil?erro=salvar");
  if (before?.cover !== value) await removeOldPhoto(sb, before?.cover, user.id);
  revalidatePath("/perfil");
  redirect("/perfil?salvo=capa");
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
