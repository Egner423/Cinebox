import type { Metadata } from "next";
import Link from "next/link";
import { Crown, History, MessageCircle, Shield, Trophy, Tv } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { AvatarPicker } from "@/components/AvatarPicker";
import { SignOutEverywhere } from "@/components/SignOutEverywhere";
import { ShareApp } from "@/components/ShareApp";
import { AppVersion } from "@/components/AppVersion";
import { SignOutButton } from "@/components/SignOutButton";
import { NewTitleNotifications } from "@/components/NewTitleNotifications";
import { clearHistory, updateDisplayName } from "@/app/actions";
import { first } from "@/components/CatalogView";
import { createServerSupabase } from "@/lib/supabase/server";
import { getProfile, requireUser } from "@/lib/auth";
import { daysLeft, formatDate, isPremiumActive } from "@/lib/premium";

export const metadata: Metadata = { title: "Meu perfil", robots: { index: false } };

export default async function ProfilePage(props: PageProps<"/perfil">) {
  const user = await requireUser("/perfil");
  const profile = await getProfile();
  const sp = await props.searchParams;

  const { data: sup } = await (await createServerSupabase()).rpc("support_unread_summary");
  const supportUnread = sup?.user ?? 0;
  const premium = isPremiumActive(profile?.premium_until);
  const isAdmin = profile?.role === "admin";
  const name = profile?.display_name ?? user.email ?? "";

  const flash =
    first(sp.salvo) === "nome"
      ? "Nome atualizado."
    : first(sp.salvo) === "avatar"
      ? "Avatar atualizado."
      : first(sp.salvo) === "historico"
        ? "Histórico apagado."
        : first(sp.erro) === "nome"
          ? "Digite um nome com pelo menos 2 letras."
          : first(sp.erro)
            ? "Não foi possível salvar. Tente de novo."
            : null;
  const flashIsError = !!first(sp.erro);

  return (
    <main className="mx-auto max-w-2xl px-4 pb-10 pt-24 sm:px-6">
      <div className="animate-fade-up flex items-center gap-4">
        <Avatar avatar={profile?.avatar} name={name} />
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl text-white">
            <span className="truncate">{name}</span>
            {premium && (
              <span className="flex items-center gap-1 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-2.5 py-0.5 text-xs font-bold text-black">
                <Crown size={12} /> PREMIUM
              </span>
            )}
          </h1>
          <p className="truncate text-sm text-zinc-500">{profile?.username ?? user.email}</p>
        </div>
      </div>

      {flash && (
        <p
          role="status"
          className={`mt-5 rounded-lg border px-3 py-2 text-sm ${
            flashIsError
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {flash}
        </p>
      )}

      <section className="mt-8 rounded-2xl border border-gold-500/25 bg-gradient-to-br from-ink-800 to-ink-900 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg text-white">
          <Crown size={18} className="text-gold-400" /> Seu plano
        </h2>
        {isAdmin ? (
          <p className="mt-2 text-sm text-zinc-400">Conta administrativa. Sem anúncios e sem vencimento.</p>
        ) : premium ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-zinc-500">Plano</dt>
              <dd className="font-semibold text-gold-300">Premium</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Vence em</dt>
              <dd className="font-semibold text-white">{formatDate(profile?.premium_until)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">Dias restantes</dt>
              <dd className="font-semibold text-white">{daysLeft(profile?.premium_until)} dias</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-zinc-400">
            Plano <strong className="text-zinc-200">Free</strong>: com anúncios antes dos filmes e episódios.
          </p>
        )}
        {!isAdmin && (
          <Link
            href="/premium"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-5 py-2.5 text-sm font-bold text-black transition hover:brightness-110 active:scale-95"
          >
            <Crown size={16} /> {premium ? "Renovar Premium" : "Comprar Premium"}
          </Link>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Nome de exibição</h2>
        <form action={updateDisplayName} className="mt-3 flex gap-2">
          <input
            name="name"
            defaultValue={profile?.display_name ?? ""}
            minLength={2}
            maxLength={60}
            required
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-base outline-none focus:border-gold-500/70"
          />
          <button
            type="submit"
            className="rounded-xl border border-gold-500/50 px-5 text-sm font-semibold text-gold-300 transition hover:bg-gold-500/10 active:scale-95"
          >
            Salvar
          </button>
        </form>
        <p className="mt-2 text-xs text-zinc-500">E-mail da conta: {user.email}</p>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Avatar</h2>
        <AvatarPicker current={profile?.avatar ?? null} name={name} />
      </section>

      <NewTitleNotifications />

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Meus aparelhos</h2>
        <p className="mt-2 text-sm text-zinc-400">Sua conta pode ser usada em até 2 aparelhos. Veja quais são e remova os que não usa mais.</p>
        <Link href="/aparelhos" className="mt-4 inline-block rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 hover:bg-gold-500/10">
          Ver meus aparelhos
        </Link>
        <Link href="/tv" className="ml-2 mt-4 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 hover:bg-gold-500/10">
          <Tv size={14} /> Entrar na TV
        </Link>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Ranking semanal</h2>
        <p className="mt-2 text-sm text-zinc-400">Ganhe pontos assistindo e dispute 4 dias de Premium toda semana.</p>
        <Link href="/ranking" className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 hover:bg-gold-500/10">
          <Trophy size={14} /> Ver ranking
        </Link>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Suporte</h2>
        <p className="mt-2 text-sm text-zinc-400">Dúvida ou problema? Escreva para a gente e a resposta chega aqui no app.</p>
        <Link href="/suporte" className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 hover:bg-gold-500/10">
          <MessageCircle size={14} /> Falar com o suporte
          {supportUnread > 0 && <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{supportUnread}</span>}
        </Link>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <h2 className="font-display text-lg text-white">Convide amigos</h2>
        <p className="mt-2 text-sm text-zinc-400">Mande o link para baixar o app pelo WhatsApp, com a mensagem já pronta.</p>
        <div className="mt-4">
          <ShareApp />
        </div>
      </section>

      <section className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/continuar"
          className="flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-zinc-200 transition hover:bg-white/10"
        >
          <History size={16} /> Meu histórico
        </Link>
        {isAdmin && (
          <Link
            href="/admin"
            className="flex items-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 transition hover:bg-gold-500/10"
          >
            <Shield size={16} /> Painel administrativo
          </Link>
        )}
        <SignOutButton />
        <SignOutEverywhere />
      </section>

      <form action={clearHistory} className="mt-8 border-t border-white/5 pt-5">
        <button type="submit" className="text-xs text-zinc-500 underline-offset-2 transition hover:text-red-400 hover:underline">
          Apagar todo o meu histórico de reprodução
        </button>
      </form>
      <AppVersion />
    </main>
  );
}
