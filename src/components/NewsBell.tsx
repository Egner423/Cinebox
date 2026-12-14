"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";

const KEY = "cinebox:novidades-visto";

function seen() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Sino do cabeçalho: mostra um ponto quando há aviso mais novo que o último que a pessoa viu. */
export function NewsBell() {
  const pathname = usePathname();
  const [latest, setLatest] = useState<string | null>(null);
  const [lastSeen, setLastSeen] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await getBrowserClient()
        .from("announcements")
        .select("created_at")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      setLatest(data?.created_at ?? null);
      setLastSeen(seen());
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const unread = Boolean(latest && (!lastSeen || new Date(latest) > new Date(lastSeen)));
  return (
    <Link
      href="/novidades"
      aria-label={unread ? "Novidades (tem aviso novo)" : "Novidades"}
      className="relative grid h-9 w-9 place-items-center rounded-full text-zinc-200 transition hover:bg-white/10"
    >
      <Bell size={20} />
      {unread && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-gold-400 ring-2 ring-ink-950" />}
    </Link>
  );
}

/** Na página Novidades: marca tudo como visto. */
export function MarkAnnouncementsSeen({ latest }: { latest: string | null }) {
  useEffect(() => {
    if (!latest) return;
    try {
      localStorage.setItem(KEY, latest);
    } catch {
      /* sem armazenamento: o ponto volta na próxima visita */
    }
  }, [latest]);
  return null;
}
