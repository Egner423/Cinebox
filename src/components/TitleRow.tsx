import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { TitleCardData } from "@/lib/catalog";
import { TitleCard } from "@/components/TitleCard";

export function TitleRow({
  heading,
  titles,
  href,
  ranked,
  lazy,
}: {
  heading: string;
  titles: TitleCardData[];
  href?: string;
  ranked?: boolean;
  lazy?: boolean;
}) {
  if (titles.length === 0) return null;
  return (
    <section className={lazy ? "animate-fade-up row-lazy" : "animate-fade-up"}>
      <div className="mb-3 flex items-end justify-between px-4 sm:px-6 lg:px-10">
        <h2 className="flex items-center gap-3 font-display text-lg tracking-wide text-white sm:text-xl">
          <span className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-300 to-gold-600" />
          {heading}
        </h2>
        {href && (
          <Link
            href={href}
            className="flex items-center text-xs font-medium text-gold-400 transition hover:text-gold-200"
          >
            Ver tudo <ChevronRight size={14} />
          </Link>
        )}
      </div>
      <ul className="scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 sm:px-6 lg:px-10">
        {titles.map((t, i) => (
          <li key={t.id} className="w-[38vw] shrink-0 snap-start sm:w-40 md:w-44 lg:w-48">
            {ranked ? (
              <div className="relative">
                <TitleCard title={t} priority={!lazy && i < 3} />
                <span
                  aria-label={`Posição ${i + 1}`}
                  className="pointer-events-none absolute -left-1 bottom-2 z-10 font-display text-6xl font-bold leading-none text-gold-400 [text-shadow:0_2px_12px_rgba(0,0,0,0.95)] sm:text-7xl"
                >
                  {i + 1}
                </span>
              </div>
            ) : (
              <TitleCard title={t} priority={!lazy && i < 3} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
