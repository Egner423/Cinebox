"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { offlineAvailable, offlineClearAll } from "@/lib/offline";

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      if (offlineAvailable()) await offlineClearAll();
    } catch {
      /* sem app */
    }
    await getBrowserClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className="flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-zinc-200 transition hover:bg-white/10 active:scale-95 disabled:opacity-60"
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />} Sair da conta
    </button>
  );
}
