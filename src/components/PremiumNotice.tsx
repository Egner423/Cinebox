"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, X } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { daysLeft, formatDate, isPremiumActive } from "@/lib/premium";

const KEY = "cinebox:premium-aviso";
const WARN_DAYS = 3;
const EXPIRED_WINDOW_DAYS = 7;

type Notice = { kind: "soon" | "expired"; text: string };

/** Faixa discreta quando o Premium está acabando (≤ 3 dias) ou acabou há pouco (≤ 7 dias). Some por 1 dia ao fechar. */
export function PremiumNotice() {
  const pathname = usePathname();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const sb = getBrowserClient();
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return;
      const { data } = await sb.from("profiles").select("premium_until").eq("id", auth.user.id).maybeSingle();
      const until = data?.premium_until;
      if (!until || cancelled) return;
      let n: Notice | null = null;
      if (isPremiumActive(until)) {
        const d = daysLeft(until);
        if (d <= WARN_DAYS) {
          n = {
            kind: "soon",
            text: d <= 1 ? `Seu Premium termina em breve (${formatDate(until)}).` : `Seu Premium termina em ${d} dias (${formatDate(until)}).`,
          };
        }
      } else {
        const ago = (Date.now() - new Date(until).getTime()) / 86_400_000;
        if (ago <= EXPIRED_WINDOW_DAYS) n = { kind: "expired", text: `Seu Premium terminou em ${formatDate(until)}. Os anúncios voltaram.` };
      }
      if (!n) return;
      try {
        const closed = localStorage.getItem(KEY);
        if (closed && Date.now() - Number(closed) < 86_400_000) return;
      } catch {
        /* sem armazenamento: mostra */
      }
      setNotice(n);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!notice) return null;
  if (/^\/(assistir|admin|premium|entrar|cadastro)/.test(pathname)) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-[55] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-gold-500/40 bg-ink-900/95 px-4 py-3 text-sm shadow-2xl backdrop-blur md:bottom-4"
    >
      <Crown size={18} className="shrink-0 text-gold-400" />
      <p className="min-w-0 flex-1 text-zinc-200">
        {notice.text}{" "}
        <Link href="/premium" className="font-semibold text-gold-300 underline-offset-2 hover:underline">
          Renovar
        </Link>
      </p>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => {
          setNotice(null);
          try {
            localStorage.setItem(KEY, String(Date.now()));
          } catch {
            /* ignora */
          }
        }}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-white/10"
      >
        <X size={16} />
      </button>
    </div>
  );
}
