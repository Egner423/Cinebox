"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Loader2, Plus } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type State = "loading" | "in" | "out";

export function MyListButton({ titleId, className }: { titleId: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const sb = getBrowserClient();
    sb.auth.getSession().then(async ({ data }) => {
      const uid = data.session?.user.id;
      if (!uid) {
        if (!cancelled) setState("out");
        return;
      }
      const { data: row } = await sb
        .from("my_list")
        .select("title_id")
        .eq("user_id", uid)
        .eq("title_id", titleId)
        .maybeSingle();
      if (!cancelled) setState(row ? "in" : "out");
    });
    return () => {
      cancelled = true;
    };
  }, [titleId]);

  async function toggle() {
    setError(null);
    const sb = getBrowserClient();
    const { data } = await sb.auth.getUser();
    const uid = data.user?.id;
    if (!uid) {
      router.push(`/entrar?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBusy(true);
    const previous = state;
    setState(previous === "in" ? "out" : "in"); // resposta imediata na tela
    const { error: err } =
      previous === "in"
        ? await sb.from("my_list").delete().eq("user_id", uid).eq("title_id", titleId)
        : await sb.from("my_list").insert({ user_id: uid, title_id: titleId });
    setBusy(false);
    if (err) {
      setState(previous);
      setError("Não foi possível atualizar sua lista. Tente de novo.");
    } else {
      router.refresh();
    }
  }

  const inList = state === "in";
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy || state === "loading"}
        aria-pressed={inList}
        className={cn(
          "flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition active:scale-95 disabled:opacity-60",
          inList
            ? "border-gold-500/70 bg-gold-500/15 text-gold-300"
            : "border-white/25 bg-white/10 text-white hover:bg-white/20",
          className,
        )}
      >
        {state === "loading" || busy ? (
          <Loader2 size={18} className="animate-spin" />
        ) : inList ? (
          <Check size={18} />
        ) : (
          <Plus size={18} />
        )}
        {inList ? "Na minha lista" : "Minha Lista"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
