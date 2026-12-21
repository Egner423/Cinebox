import type { Metadata } from "next";
import Link from "next/link";
import { Crown, Trophy } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { first } from "@/components/CatalogView";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { setRankingOptIn } from "@/app/actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Ranking", robots: { index: false } };

export default async function RankingPage(props: PageProps<"/ranking">) {
  await requireUser("/ranking");
  const sp = await props.searchParams;
  const past = first(sp.semana) === "passada";
  const sb = await createServerSupabase();
  await sb.rpc("ranking_settle"); // fecha semanas encerradas e entrega o prêmio, se houver
  const [{ data: me }, { data: rows }, { data: monthly }] = await Promise.all([
    sb.rpc("my_ranking"),
    sb.rpc("ranking_week", { p_offset: past ? 1 : 0 }),
    sb.rpc("last_monthly_winner"),
  ]);
  const mw = monthly as null | { name: string; month: string; prize_days: number; is_me: boolean };
  const list = rows ?? [];
  const end = me ? new Date(me.week_end) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-10 pt-24 sm:px-6">
      <h1 className="flex items-center gap-3 font-display text-3xl text-white">
        <Trophy className="text-gold-400" /> Ranking
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Cada filme que você assiste até o fim vale <b className="text-zinc-300">10 pontos</b> e cada episódio vale <b className="text-zinc-300">2</b>. Cada título pontua uma vez. O 1º lugar da semana ganha{" "}
        <b className="text-gold-300">4 dias de Premium</b>.
      </p>

      {me?.last_winner && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm text-gold-200">
          <Crown size={16} className="shrink-0" />
          {me.last_winner.is_me ? "Você ganhou" : `${me.last_winner.name} ganhou`} o prêmio da última semana com {me.last_winner.points} pontos.
        </p>
      )}

      {mw && (
        <p className="mt-3 flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm text-gold-200">
          <Crown size={16} className="shrink-0" />
          Sorteio mensal ({new Date(mw.month + "T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}):{" "}
          {mw.is_me ? "você ganhou" : `${mw.name} ganhou`} {mw.prize_days} dia(s) de Premium.
        </p>
      )}
      <p className="mt-3 text-xs text-zinc-500">
        Todo mês sorteamos Premium entre os 10 que mais usaram o app (só quem participa do ranking). Use o app todo dia para ficar no topo.
      </p>

      <section className="mt-5 rounded-2xl border border-white/10 bg-ink-900 p-5">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="font-display text-2xl text-gold-300">{me?.week_points ?? 0}</p>
            <p className="text-[11px] text-zinc-500">pontos na semana</p>
          </div>
          <div>
            <p className="font-display text-2xl text-gold-300">{me?.opt_in ? (me.rank ? `${me.rank}º` : "—") : "—"}</p>
            <p className="text-[11px] text-zinc-500">sua posição</p>
          </div>
          <div>
            <p className="font-display text-2xl text-gold-300">{me?.total_points ?? 0}</p>
            <p className="text-[11px] text-zinc-500">pontos no total</p>
          </div>
        </div>
        {end && <p className="mt-3 text-center text-xs text-zinc-500">A semana termina em {end.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" })}, à meia-noite.</p>}

        <form action={setRankingOptIn} className="mt-4 border-t border-white/10 pt-4">
          <input type="hidden" name="on" value={me?.opt_in ? "0" : "1"} />
          {me?.opt_in ? (
            <>
              <p className="text-sm text-zinc-400">Você aparece no ranking com seu nome e avatar.</p>
              <button className="mt-3 rounded-full border border-white/15 px-5 py-2.5 text-sm text-zinc-300 active:scale-95">Sair do ranking</button>
            </>
          ) : (
            <>
              <p className="text-sm text-zinc-400">Seus pontos já contam, mas você só aparece no ranking (e concorre ao prêmio) se participar. Seu <b className="text-zinc-200">nome do perfil</b> e avatar ficarão visíveis para os outros.</p>
              <button className="mt-3 rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-6 py-2.5 text-sm font-semibold text-black active:scale-95">Participar do ranking</button>
              <p className="mt-2 text-xs text-zinc-600">Quer mudar o nome ou o avatar? <Link href="/perfil" className="text-gold-400 underline">Abra o Perfil</Link>.</p>
            </>
          )}
        </form>
      </section>

      <div role="tablist" className="mt-6 flex gap-2">
        {[
          { label: "Esta semana", href: "/ranking", active: !past },
          { label: "Semana passada", href: "/ranking?semana=passada", active: past },
        ].map((t) => (
          <Link key={t.href} href={t.href} role="tab" aria-selected={t.active} className={cn("rounded-full border px-4 py-1.5 text-sm", t.active ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 text-zinc-400")}>
            {t.label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="mt-8 text-center text-sm text-zinc-500">Ninguém no ranking {past ? "nessa semana" : "ainda"}. Assista um filme até o fim e participe!</p>
      ) : (
        <ol className="mt-4 space-y-2">
          {list.map((r) => (
            <li key={r.rank} className={cn("flex items-center gap-3 rounded-xl border p-3", r.is_me ? "border-gold-500/50 bg-gold-500/10" : "border-white/5 bg-ink-900")}>
              <span className={cn("w-7 text-center font-display text-lg", r.rank === 1 ? "text-gold-300" : "text-zinc-500")}>{r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : r.rank}</span>
              <Avatar avatar={r.avatar} name={r.name} className="h-10 w-10 text-base" iconSize={18} allowPhoto={false} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">
                {r.name}
                {r.is_me && <span className="ml-2 text-xs text-gold-300">(você)</span>}
              </span>
              <span className="font-display text-gold-300">{r.points} pts</span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
