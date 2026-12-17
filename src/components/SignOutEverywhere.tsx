"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";

export function SignOutEverywhere() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!window.confirm("Sair da conta em TODOS os aparelhos (inclusive neste)? Você precisará entrar de novo.")) return;
    setBusy(true);
    const sb = getBrowserClient();
    try {
      const { data } = await sb.from("user_devices").select("id");
      await Promise.all((data ?? []).map((d) => sb.rpc("remove_device", { p_device_id: d.id })));
    } catch {
      /* segue: o mais importante é encerrar as sessões */
    }
    await sb.auth.signOut({ scope: "global" });
    router.push("/entrar");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={go}
      disabled={busy}
      className="flex items-center gap-2 rounded-full border border-red-500/40 px-5 py-2.5 text-sm text-red-300 transition hover:bg-red-500/10 active:scale-95 disabled:opacity-60"
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />} Sair de todos os aparelhos
    </button>
  );
}
