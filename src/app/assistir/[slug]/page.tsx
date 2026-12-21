import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Ban, VideoOff } from "lucide-react";
import { AdGate } from "@/components/AdGate";
import { first } from "@/components/CatalogView";
import { Player } from "@/components/Player";
import { cookies } from "next/headers";
import { getProfile, requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Assistir", robots: { index: false } };

type Ep = {
  id: string;
  episode_number: number;
  name: string;
  season_number: number;
  audio_delay_ms: number;
  intro_start_s: number | null;
  intro_end_s: number | null;
};

function Notice({ icon, title, text, backHref }: { icon: React.ReactNode; title: string; text: string; backHref: string }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <div className="mx-auto mb-4 w-fit text-gold-500">{icon}</div>
        <h1 className="font-display text-2xl text-white">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-400">{text}</p>
        <Link
          href={backHref}
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-6 py-2.5 text-sm text-gold-300 transition hover:bg-gold-500/10"
        >
          <ArrowLeft size={16} /> Voltar
        </Link>
      </div>
    </div>
  );
}

export default async function WatchPage(props: PageProps<"/assistir/[slug]">) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const user = await requireUser(`/assistir/${slug}`);
  const sb = await createServerSupabase();
  const backHref = `/titulo/${slug}`;

  // Limite de aparelhos: este aparelho precisa estar registrado na conta (a tela "Meus aparelhos" resolve).
  const deviceKey = (await cookies()).get("cinebox_device")?.value ?? "";
  const { data: deviceOk } = await sb.rpc("is_device_registered", { p_device_key: deviceKey || "sem-chave-registrada" });
  if (!deviceOk) redirect(`/aparelhos?limite=1&next=${encodeURIComponent(`/assistir/${slug}`)}`);

  const { data: title, error } = await sb
    .from("titles")
    .select("id, slug, kind, title, audio_delay_ms, seasons(id, season_number, episodes(id, episode_number, name, audio_delay_ms, intro_start_s, intro_end_s))")
    .eq("slug", slug)
    .order("season_number", { referencedTable: "seasons", ascending: true })
    .order("episode_number", { referencedTable: "seasons.episodes", ascending: true })
    .maybeSingle();
  if (error) throw new Error(`Falha ao carregar o título: ${error.message}`);
  if (!title) notFound();

  const raw = title as unknown as {
    id: string;
    slug: string;
    kind: "movie" | "series";
    title: string;
    audio_delay_ms: number;
    seasons: Array<{ season_number: number; episodes: Array<{ id: string; episode_number: number; name: string; audio_delay_ms: number; intro_start_s: number | null; intro_end_s: number | null }> }>;
  };
  const episodes: Ep[] = (raw.seasons ?? []).flatMap((s) =>
    s.episodes.map((e) => ({ ...e, season_number: s.season_number })),
  );

  const { data: hist } = await sb
    .from("watch_history")
    .select("episode_id, position_seconds, completed")
    .eq("user_id", user.id)
    .eq("title_id", raw.id)
    .maybeSingle();

  // Qual episódio? (?ep=...) > o último do histórico > o primeiro
  let current: Ep | null = null;
  if (raw.kind === "series") {
    const wanted = first(sp.ep);
    current =
      episodes.find((e) => e.id === wanted) ?? episodes.find((e) => e.id === hist?.episode_id) ?? episodes[0] ?? null;
    if (!current) {
      return (
        <Notice
          icon={<VideoOff size={44} />}
          title="Sem episódios ainda"
          text="Os episódios desta série ainda não foram cadastrados."
          backHref={backHref}
        />
      );
    }
  }

  // O link do vídeo só aparece se o banco permitir: Premium, sem anúncios ativos ou anúncio já concluído.
  const sourceQuery = sb.from("video_sources").select("url, format");
  const { data: source } = await (raw.kind === "movie"
    ? sourceQuery.eq("title_id", raw.id)
    : sourceQuery.eq("episode_id", current!.id)
  ).maybeSingle();

  if (!source) {
    const { data: ad, error: adError } = await sb.rpc("start_ad", {
      p_title_id: raw.id,
      p_episode_id: current?.id ?? null,
    });

    if (adError) {
      const suspended = adError.code === "42501";
      let suspensionText = "Sua conta está suspensa. Fale com o suporte para saber mais.";
      if (suspended) {
        const { data: sus } = await sb.rpc("my_suspension");
        if (sus?.suspended) {
          const until = sus.until ? ` até ${new Date(sus.until).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "";
          suspensionText = `Sua conta está suspensa${until}.${sus.reason ? ` Motivo: ${sus.reason}.` : ""} Fale com o suporte para saber mais.`;
        }
      }
      return (
        <Notice
          icon={<Ban size={44} />}
          title={suspended ? "Conta suspensa" : "Não foi possível abrir"}
          text={
            suspended
              ? suspensionText
              : "Tivemos um problema ao preparar este conteúdo. Tente de novo em instantes."
          }
          backHref={backHref}
        />
      );
    }

    if (ad?.required) {
      return (
        <div className="h-full overflow-y-auto">
          <AdGate
            viewId={ad.view_id}
            ad={ad.ad}
            contentTitle={current ? `${raw.title} · ${current.name}` : raw.title}
            backHref={backHref}
          />
        </div>
      );
    }

    return (
      <Notice
        icon={<VideoOff size={44} />}
        title="Vídeo ainda não disponível"
        text="Este conteúdo ainda não tem um vídeo cadastrado. Volte em breve."
        backHref={backHref}
      />
    );
  }

  const idx = current ? episodes.findIndex((e) => e.id === current!.id) : -1;
  const next = idx >= 0 ? episodes[idx + 1] : undefined;
  const startAt =
    hist && !hist.completed && (raw.kind === "movie" || hist.episode_id === current?.id) ? hist.position_seconds : 0;

  return (
    <Player
      key={current?.id ?? raw.id}
      userId={user.id}
      titleId={raw.id}
      episodeId={current?.id ?? null}
      title={raw.title}
      subtitle={current ? `T${current.season_number} E${current.episode_number} · ${current.name}` : null}
      src={source.url}
      format={source.format}
      startAt={startAt}
      backHref={backHref}
      nextHref={next ? `/assistir/${raw.slug}?ep=${next.id}` : null}
      nextEpisodeId={next?.id ?? null}
      nextLabel={next ? `T${next.season_number} E${next.episode_number} · ${next.name}` : null}
      audioDelayMs={(current ? current.audio_delay_ms : raw.audio_delay_ms) ?? 0}
      isAdmin={(await getProfile())?.role === "admin"}
      introStart={current?.intro_start_s ?? null}
      introEnd={current?.intro_end_s ?? null}
    />
  );
}
