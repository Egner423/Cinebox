"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Info, Play } from "lucide-react";
import type { HeroData } from "@/lib/catalog";
import { bannerUrl, posterUrl } from "@/lib/images";
import { cn, formatDuration, kindLabel } from "@/lib/utils";

export function HeroCarousel({ items }: { items: HeroData[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = items.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), 8000);
    return () => window.clearInterval(id);
  }, [count, paused]);

  if (count === 0) return null;

  function onTouchEnd(e: React.TouchEvent) {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 50) return;
    setIndex((i) => (dx < 0 ? (i + 1) % count : (i - 1 + count) % count));
  }

  return (
    <section
      className="relative h-[78svh] min-h-[460px] w-full overflow-hidden sm:h-[82vh]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={onTouchEnd}
      aria-roledescription="carrossel"
      aria-label="Destaques"
    >
      {items.map((t, i) => {
        const src = bannerUrl(t) ?? posterUrl(t, "w780");
        const active = i === index;
        const duration = formatDuration(t.duration_minutes);
        return (
          <article
            key={t.id}
            aria-hidden={!active}
            className={cn(
              "absolute inset-0 transition-opacity duration-1000",
              active ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            {src ? (
              <Image
                src={src}
                alt=""
                fill
                sizes="100vw"
                priority={i === 0}
                className={cn(
                  "object-cover object-top transition-transform duration-[9000ms] ease-out",
                  active ? "scale-105" : "scale-100",
                )}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-ink-700 via-ink-900 to-black" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-black/30" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/20 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1500px] px-4 pb-16 sm:px-6 sm:pb-24 lg:px-10">
              <div key={active ? "on" : "off"} className={cn("max-w-2xl", active && "animate-fade-up")}>
                <p className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gold-300">
                  <span>{kindLabel(t.kind)}</span>
                  {t.release_year && <span className="text-zinc-400">· {t.release_year}</span>}
                  {duration && <span className="text-zinc-400">· {duration}</span>}
                  {t.age_rating && (
                    <span className="rounded border border-gold-500/50 px-1.5 py-0.5 text-[10px] text-gold-300">
                      {t.age_rating}
                    </span>
                  )}
                </p>
                <h1 className="font-display text-4xl leading-tight text-white drop-shadow-lg sm:text-6xl">
                  {t.title}
                </h1>
                {t.synopsis && (
                  <p className="mt-4 line-clamp-3 max-w-xl text-sm leading-relaxed text-zinc-200 sm:text-base">
                    {t.synopsis}
                  </p>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  {t.has_video && (
                    <Link
                      href={`/assistir/${t.slug}`}
                      tabIndex={active ? 0 : -1}
                      className="flex items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-600 px-6 py-3 text-sm font-bold text-black shadow-lg shadow-gold-600/30 transition hover:brightness-110 active:scale-95"
                    >
                      <Play size={18} fill="currentColor" /> Assistir
                    </Link>
                  )}
                  <Link
                    href={`/titulo/${t.slug}`}
                    tabIndex={active ? 0 : -1}
                    className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 active:scale-95"
                  >
                    <Info size={18} /> Detalhes
                  </Link>
                </div>
              </div>
            </div>
          </article>
        );
      })}

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-6 flex justify-center gap-2 sm:bottom-10">
          {items.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Ir para ${t.title}`}
              aria-current={i === index}
              className={cn(
                "h-1.5 rounded-full transition-all duration-500",
                i === index ? "w-8 bg-gold-400" : "w-3 bg-white/30 hover:bg-white/60",
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}
