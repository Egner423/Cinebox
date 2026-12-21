import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Download, History, MessageCircle, Shield, Star, Trophy, Tv } from "lucide-react";
import { CoverPicker } from "@/components/CoverPicker";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { COVERS, mediaUrl } from "@/lib/avatars";
import { formatWatchTime, frameFor, levelInfo } from "@/lib/levels";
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

function coverStyle(cover: string | null | undefined): React.CSSProperties {
  if (cover?.startsWith("photo:")) return { backgroundImage: `url(${mediaUrl(cover.slice(6))})`, backgroundSize: "cover", backgroundPosition: "center" };
  const c = cover?.startsWith("grad:") ? COVERS[cover.slice(5)] : null;
  return { background: (c ?? COVERS.gold).css };
}

export default async function ProfilePage(props: PageProps<"/perfil">) {
  const user = await requireUser("/perfil");
  const profile = await getProfile();
  const sp = await props.searchParams;

  const { data: sup } = await (await createServerSupabase()).rpc("support_unread_summary");
  const supportUnread = sup?.user ?? 0;
  const premium = isPremiumActive(profile?.premium_until);
  const isAdmin = profile?.role === "admin";
  const forever = !!profile?.premium_until && new Date(profile.premium_until).getFullYear() >= 2090;
  const name = profile?.display_name ?? user.email ?? "";

  const { data: st } = await (await createServerSupabase()).rpc("my_profile_stats");
  const stats = st?.[0] ?? { xp: 0, watched: 0, movies: 0, episodes: 0, animes: 0 };
  const lv = levelInfo(stats.xp);
  const { data: act } = await (await createServerSupabase()).rpc("my_activity_stats");
  const activity = act?.[0] ?? { seconds: 0, streak: 0, days: 0 };
  const frame = frameFor(lv.level);
  const statsFull = { ...stats, level: lv.level, premium, customAvatar: !!profile?.avatar, ranking: !!profile?.ranking_opt_in };
  const unlocked = ACHIEVEMENTS.filter((a) => a.ok(statsFull)).length;
  const joined = new Date(profile?.created_at ?? user.created_at).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

  const flash =
    first(sp.salvo) === "nome"
      ? "Nome atualizado."
    : first(sp.salvo) === "avatar"
      ? "Avatar atualizado."
    : first(sp.salvo) === "capa"
      ? "Capa atualizada."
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
      <div className="animate-fade-up -mx-4 -mt-24 sm:-mx-6">
        <div className="relative h-48 w-full" style={coverStyle(profile?.cover)}>
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink-950 to-transparent" />
          <div className="absolute bottom-3 right-4">
            <CoverPicker />
          </div>
        </div>
        <div className="px-4 sm:px-6">
          <div className="-mt-12 flex items-end justify-between">
            <div
              className="relative z-10 rounded-full border-4 border-ink-950 bg-ink-950"
              style={frame.current ? { boxShadow: `0 0 0 3px ${frame.current.color}, 0 0 20px ${frame.current.glow}` } : undefined}
            >
              <Avatar avatar={profile?.avatar} name={name} className="h-24 w-24 text-4xl" iconSize={40} />
            </div>
            <a href="#editar" className="mb-1 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white active:scale-95">
              Editar perfil
            </a>
          </div>
          <h1 className="mt-3 flex flex-wrap items-center gap-2 font-display text-2xl text-white">
            <span className="truncate">{name}</span>
            {premium && (
              <span className="flex items-center gap-1 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-2.5 py-0.5 text-xs font-bold text-black">
                <Crown size={12} /> PREMIUM
              </span>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className="flex items-center gap-1 rounded-full border border-gold-500/60 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20 active:scale-95"
              >
                <Shield size={12} /> Painel admin
              </Link>
            )}
          </h1>
          <p className="truncate text-sm text-zinc-500">@{profile?.username ?? user.email}</p>
          <p className="mt-1 text-sm text-zinc-500">Entrou em {joined}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-500/40 bg-gold-500/10 px-3 py-1 text-sm font-semibold text-gold-300">
            <Star size={14} /> Nível {lv.level}
          </span>
          <p className="mt-2 text-xs text-zinc-500">
            {frame.current ? `Moldura ${frame.current.name}` : "Sem moldura ainda"}
            {frame.next ? ` · próxima: ${frame.next.name} no nível ${frame.next.minLevel}` : " · moldura máxima!"}
          </p>
        </div>
      </div>

      <section className="mt-6 rounded-2xl border border-gold-500/25 bg-ink-900 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg text-white">
            Nível {lv.level} <span className="text-zinc-500">→</span> Nível {lv.level + 1}
          </h2>
          <span className="text-sm text-zinc-400">
            {stats.xp} / {lv.next} XP
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={lv.pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-red-500 via-gold-300 to-gold-500" style={{ width: `${lv.pct}%` }} />
        </div>
        <p className="mt-2 text-center text-sm text-zinc-400">Faltam {lv.missing} XP para o próximo nível</p>
        <p className="mt-1 text-center text-xs text-zinc-600">O XP vem dos pontos do ranking: assistir filmes e episódios até o fim.</p>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[
          [stats.watched, "Assistidos"],
          [stats.movies, "Filmes"],
          [stats.episodes, "Episódios"],
        ].map(([n, l]) => (
          <div key={l} className="rounded-2xl border border-white/10 bg-ink-900 py-4">
            <p className="font-display text-2xl text-white">{n}</p>
            <p className="text-xs text-zinc-400">{l}</p>
          </div>
        ))}
      </section>

      <section className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl border border-white/10 bg-ink-900 py-4">
          <p className="font-display text-2xl text-white">{activity.streak > 0 ? "🔥 " : ""}{activity.streak}</p>
          <p className="text-xs text-zinc-400">{activity.streak === 1 ? "dia seguido" : "dias seguidos"}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-900 py-4">
          <p className="font-display text-2xl text-white">{formatWatchTime(activity.seconds)}</p>
          <p className="text-xs text-zinc-400">tempo assistido</p>
        </div>
        <p className="col-span-2 text-xs text-zinc-600">
          A sequência conta os dias em que você assistiu. Ela só zera se você ficar um dia inteiro sem assistir.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="font-display text-lg text-white">
          Conquistas <span className="text-sm text-zinc-500">{unlocked}/{ACHIEVEMENTS.length}</span>
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {ACHIEVEMENTS.map((a) => {
            const ok = a.ok(statsFull);
            return (
              <div
                key={a.id}
                title={a.hint}
                className={`flex flex-col items-center rounded-2xl border p-3 text-center ${ok ? "border-gold-500/40 bg-gold-500/10" : "border-white/10 bg-ink-900 opacity-60"}`}
              >
                <a.icon size={26} className={ok ? "text-gold-300" : "text-zinc-500"} />
                <p className={`mt-1.5 text-xs font-semibold ${ok ? "text-white" : "text-zinc-400"}`}>{a.title}</p>
                <p className="mt-0.5 text-[10px] leading-tight text-zinc-500">{ok ? "Conquistada" : a.hint}</p>
              </div>
            );
          })}
        </div>
      </section>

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
              <dd className="font-semibold text-white">{forever ? "Nunca (permanente)" : formatDate(profile?.premium_until)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-zinc-500">Dias restantes</dt>
              <dd className="font-semibold text-white">{forever ? "Ilimitado" : `${daysLeft(profile?.premium_until)} dias`}</dd>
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

      <section id="editar" className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 bg-ink-900 p-5">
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
        <h2 className="font-display text-lg text-white">Downloads</h2>
        <p className="mt-2 text-sm text-zinc-400">Assista sem internet no app do celular (Premium).</p>
        <Link href="/downloads" className="mt-4 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-5 py-2.5 text-sm text-gold-300 hover:bg-gold-500/10">
          <Download size={14} /> Meus downloads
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
