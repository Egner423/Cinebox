"use client";

import { useState } from "react";
import { Loader2, Tv } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { tvLoginCall } from "@/lib/tvLogin";
import { btnGold, inputCls } from "@/components/admin/ui";

const ERRORS: Record<string, string> = {
  code: "Código inválido ou vencido. Confira o código que aparece na TV (ou gere um novo).",
  admin: "A conta do administrador não pode entrar pela TV por código.",
  blocked: "Esta conta está bloqueada.",
  auth: "Sua sessão expirou. Entre de novo no celular.",
};

export function TvCodeApprove() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await getBrowserClient().auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setMsg({ ok: false, text: ERRORS.auth });
        return;
      }
      const r = await tvLoginCall<{ ok?: boolean; error?: string }>({ action: "approve", code }, token);
      if (r.data.ok) {
        setMsg({ ok: true, text: "Pronto! A TV vai entrar na sua conta em alguns segundos." });
        setCode("");
      } else {
        setMsg({ ok: false, text: ERRORS[r.data.error ?? ""] ?? "Não foi possível liberar a TV. Tente de novo." });
      }
    } catch {
      setMsg({ ok: false, text: "Sem conexão. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        placeholder="CÓDIGO"
        aria-label="Código que aparece na TV"
        className={inputCls + " text-center font-mono text-2xl tracking-[0.3em]"}
      />
      <button type="submit" disabled={busy || code.length !== 6} className={btnGold + " flex w-full items-center justify-center gap-2 disabled:opacity-60"}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Tv size={16} />} Liberar a TV
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
