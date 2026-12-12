"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { bannerUrl, posterUrl } from "@/lib/images";
import type { TitleCardData } from "@/lib/catalog";

export type ContinueItem = {
  position_seconds: number;
  duration_seconds: number | null;
  completed?: boolean;
  titles: TitleCardData;
};

export async function fetchContinueItems(limit = 12): Promise<ContinueItem[] | null> {
  const sb = getBrowserClient();
  const { data: sess } = await sb.auth.getSession();
  if (!sess.session) return null;
  const { data } = await sb
    .from("watch_history")
    .select(
      "position_seconds, duration_seconds, titles(id, slug, kind, title, release_year, has_video, poster_path, tmdb_poster_path, banner_path, tmdb_backdrop_path)",
    )
    .eq("completed", false)
    .gt("position_seconds", 5)
    .order("updated_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as unknown as ContinueItem[]).filter((i) => i.titles);
}

export function ContinueCard({ item }: { item: ContinueItem }) {
  const t = item.titles;
  const src = bannerUrl(t, "w780") ?? posterUrl(t, "w500");
  const pct = item.completed
    ? 100
    : item.duration_seconds && item.duration_seconds > 0
      ? Math.min(100, Math.round((item.position_seconds / item.duration_seconds) * 100))
      : 0;
  return (
    <Link href={`/assistir/${t.slug}`} className="group block" aria-label={`Continuar ${t.title}`}>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/5 transition group-hover:ring-gold-500/60">
        {src && (
          <Image
            src={src}
            alt=""
            fill
            sizes="(max-width: 640px) 70vw, 320px"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-gold-300 ring-1 ring-gold-400/60 transition group-hover:scale-110">
          <Play size={20} fill="currentColor" />
        </span>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
          <div className="h-full bg-gradient-to-r from-gold-300 to-gold-600" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-medium text-zinc-100">{t.title}</p>
      <p className="text-xs text-zinc-500">{item.completed ? "Assistido" : `${pct}% assistido`}</p>
    </Link>
  );
}

/** Linha "Continuar assistindo" da página inicial. Só aparece para quem está logado e tem histórico. */
export function ContinueWatchingRow() {
  const [items, setItems] = useState<ContinueItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchContinueItems().then((res) => {
      if (!cancelled && res) setItems(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (items.length === 0) return null;
  return (
    <section className="animate-fade-up">
      <div className="mb-3 flex items-end justify-between px-4 sm:px-6 lg:px-10">
        <h2 className="flex items-center gap-3 font-display text-lg tracking-wide text-white sm:text-xl">
          <span className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-300 to-gold-600" />
          Continuar assistindo
        </h2>
        <Link href="/continuar" className="text-xs font-medium text-gold-400 hover:text-gold-200">
          Ver tudo
        </Link>
      </div>
      <ul className="scrollbar-none flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 sm:px-6 lg:px-10">
        {items.map((item) => (
          <li key={item.titles.id} className="w-[68vw] shrink-0 snap-start sm:w-72">
            <ContinueCard item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}
