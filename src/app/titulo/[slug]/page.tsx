import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Play } from "lucide-react";
import { WatchedToggle } from "@/components/WatchedMark";
import { EpisodeList } from "@/components/EpisodeList";
import { DownloadButton } from "@/components/DownloadButton";
import { MyListButton } from "@/components/MyListButton";
import { ReactionButtons } from "@/components/ReactionButtons";
import { TitleRow } from "@/components/TitleRow";
import { getSimilarTitles, getTitleBySlug } from "@/lib/catalog";
import { bannerUrl, posterUrl } from "@/lib/images";
import { formatDuration, kindLabel } from "@/lib/utils";

export const revalidate = 300;

// Sem páginas pré-geradas: cada título é gerado na primeira visita e fica em cache.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata(props: PageProps<"/titulo/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const t = await getTitleBySlug(slug);
  if (!t) return { title: "Título não encontrado" };
  const image = posterUrl(t, "w780") ?? bannerUrl(t, "w780");
  return {
    title: t.title,
    description: t.synopsis?.slice(0, 160) ?? `${t.title} no CINEBOX`,
    openGraph: { title: t.title, description: t.synopsis?.slice(0, 160), images: image ? [image] : [] },
  };
}

export default async function TitlePage(props: PageProps<"/titulo/[slug]">) {
  const { slug } = await props.params;
  const t = await getTitleBySlug(slug);
  if (!t) notFound();

  const poster = posterUrl(t);
  const banner = bannerUrl(t) ?? posterUrl(t, "w780");
  const duration = formatDuration(t.duration_minutes);
  const isSeries = t.kind === "series";
  const similar = await getSimilarTitles(
    t.id,
    t.kind,
    t.categories.map((c) => c.id),
    14,
  );

  return (
    <main>
      <section className="relative">
        <div className="absolute inset-x-0 top-0 h-[70svh] min-h-[420px] overflow-hidden">
          {banner && (
            <Image src={banner} alt="" fill priority sizes="100vw" className="object-cover object-top opacity-60" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-black/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 to-transparent" />
        </div>

        <div className="relative mx-auto flex max-w-[1200px] flex-col gap-8 px-4 pb-10 pt-28 sm:px-6 md:flex-row md:pt-36 lg:px-10">
          <div className="animate-fade-up mx-auto w-44 shrink-0 sm:w-56 md:mx-0 md:w-64">
            <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-ink-800 shadow-2xl shadow-black ring-1 ring-gold-500/30">
              {poster ? (
                <Image src={poster} alt={`Capa de ${t.title}`} fill priority sizes="256px" className="object-cover" />
              ) : (
                <div className="grid h-full place-items-center p-4 text-center font-display text-zinc-400">
                  {t.title}
                </div>
              )}
            </div>
          </div>

          <div className="animate-fade-up min-w-0 flex-1 text-center md:pt-6 md:text-left" style={{ animationDelay: "120ms" }}>
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.22em] text-gold-400">{kindLabel(t.kind)}</p>
            <h1 className="font-display text-3xl leading-tight text-white sm:text-5xl">{t.title}</h1>

            <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-zinc-300 md:justify-start">
              {t.release_year && <li>{t.release_year}</li>}
              {t.age_rating && (
                <li className="rounded border border-gold-500/50 px-1.5 py-0.5 text-xs text-gold-300">{t.age_rating}</li>
              )}
              {duration && (
                <li className="flex items-center gap-1">
                  <Clock size={14} className="text-gold-500" /> {duration}
                </li>
              )}
            </ul>

            {t.categories.length > 0 && (
              <ul className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
                {t.categories.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/${t.is_anime ? "animes" : isSeries ? "series" : "filmes"}?categoria=${c.slug}`}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 transition hover:border-gold-500/60 hover:text-gold-300"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-start justify-center gap-3 md:justify-start">
              {t.has_video ? (
                <Link
                  href={`/assistir/${t.slug}`}
                  className="flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-7 py-3 text-sm font-bold text-black shadow-lg shadow-gold-600/30 transition hover:brightness-110 active:scale-95"
                >
                  <Play size={18} fill="currentColor" /> Assistir
                </Link>
              ) : (
                <span className="rounded-full border border-white/10 bg-white/5 px-7 py-3 text-sm font-medium text-zinc-400">
                  Em breve
                </span>
              )}
              {t.has_video && !isSeries && <DownloadButton titleId={t.id} />}
              <MyListButton titleId={t.id} />
              {!isSeries && <WatchedToggle titleId={t.id} />}
              <ReactionButtons titleId={t.id} slug={t.slug} />
            </div>

            {t.synopsis && (
              <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base md:mx-0">
                {t.synopsis}
              </p>
            )}
          </div>
        </div>
      </section>

      {isSeries && (
        <section className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10">
          <h2 className="mb-4 flex items-center gap-3 font-display text-xl text-white">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-300 to-gold-600" />
            Episódios
          </h2>
          <EpisodeList slug={t.slug} seasons={t.seasons} playable={t.has_video} />
        </section>
      )}

      {similar.length > 0 && (
        <div className="mt-12 pb-10">
          <TitleRow heading="Títulos parecidos" titles={similar} />
        </div>
      )}
    </main>
  );
}
