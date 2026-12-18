import Image from "next/image";
import Link from "next/link";
import { Film } from "lucide-react";
import type { TitleCardData } from "@/lib/catalog";
import { posterUrl } from "@/lib/images";
import { WatchedBadge } from "@/components/WatchedMark";
import { kindLabel } from "@/lib/utils";

export function TitleCard({ title, priority = false }: { title: TitleCardData; priority?: boolean }) {
  const src = posterUrl(title);
  return (
    <Link href={`/titulo/${title.slug}`} className="group block w-full" aria-label={title.title}>
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl img-skeleton ring-1 ring-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:ring-gold-500/60 group-hover:shadow-[0_14px_40px_-14px_rgba(212,169,58,0.5)] group-active:scale-[0.98]">
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 22vw, 15vw"
            priority={priority}
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-ink-700 to-ink-900 p-3 text-center">
            <Film className="text-gold-600" size={28} />
            <span className="line-clamp-3 font-display text-sm text-zinc-300">{title.title}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
        <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-300 backdrop-blur">
          {title.is_anime ? "Anime" : kindLabel(title.kind)}
        </span>
        {title.kind === "movie" && <WatchedBadge targetId={title.id} />}
      </div>
      <p className="mt-2 line-clamp-1 text-sm font-medium text-zinc-100">{title.title}</p>
      {title.release_year && <p className="text-xs text-zinc-500">{title.release_year}</p>}
    </Link>
  );
}
