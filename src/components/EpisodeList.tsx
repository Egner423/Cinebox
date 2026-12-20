"use client";

import { useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import type { EpisodeRow, SeasonRow } from "@/lib/database.types";
import { DownloadButton } from "@/components/DownloadButton";
import { WatchedTag, WatchedToggle } from "@/components/WatchedMark";
import { cn, formatDuration } from "@/lib/utils";

type SeasonWithEpisodes = SeasonRow & { episodes: EpisodeRow[] };

export function EpisodeList({
  slug,
  seasons,
  playable,
}: {
  slug: string;
  seasons: SeasonWithEpisodes[];
  playable: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const withEpisodes = seasons.filter((s) => s.episodes.length > 0);

  if (withEpisodes.length === 0) {
    return <p className="text-sm text-zinc-500">Os episódios ainda não foram cadastrados.</p>;
  }

  const season = withEpisodes[Math.min(selected, withEpisodes.length - 1)];

  return (
    <div>
      {withEpisodes.length > 1 && (
        <div role="tablist" aria-label="Temporadas" className="scrollbar-none mb-4 flex gap-2 overflow-x-auto">
          {withEpisodes.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === selected}
              onClick={() => setSelected(i)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm transition active:scale-95",
                i === selected
                  ? "border-gold-500 bg-gold-500/15 text-gold-300"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:text-white",
              )}
            >
              {s.name || `Temporada ${s.season_number}`}
            </button>
          ))}
        </div>
      )}

      <ol className="space-y-2">
        {season.episodes.map((ep) => {
          const duration = formatDuration(ep.duration_minutes);
          const body = (
            <>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-700 font-display text-sm text-gold-300 transition group-hover:bg-gold-500 group-hover:text-black">
                {playable ? <Play size={16} fill="currentColor" /> : ep.episode_number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-medium text-white">
                    {ep.episode_number}. {ep.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <WatchedTag targetId={ep.id} />
                    {duration && <span className="text-xs text-zinc-500">{duration}</span>}
                  </span>
                </span>
                {ep.synopsis && (
                  <span className="mt-0.5 line-clamp-2 block text-xs text-zinc-400">{ep.synopsis}</span>
                )}
              </span>
            </>
          );
          const cls = "group flex items-center gap-3 rounded-xl border border-white/5 bg-ink-900 p-3 transition";
          return (
            <li key={ep.id} className="flex items-center gap-2">
              {playable ? (
                <Link
                  href={`/assistir/${slug}?ep=${ep.id}`}
                  className={cn(cls, "min-w-0 flex-1 hover:border-gold-500/40 hover:bg-ink-800")}
                >
                  {body}
                </Link>
              ) : (
                <div className={cn(cls, "min-w-0 flex-1 opacity-70")}>{body}</div>
              )}
              {playable && <DownloadButton titleId={season.title_id} episodeId={ep.id} compact />}
              <WatchedToggle titleId={season.title_id} episodeId={ep.id} compact />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
