"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

type Msg = { id: string; sender: "user" | "admin"; body: string; created_at: string };

export function SupportChat() {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const count = useRef(0);

  const load = useCallback(async () => {
    const sb = getBrowserClient();
    const { data: t } = await sb.from("support_tickets").select("id").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!t) {
      setMsgs([]);
      return;
    }
    const { data } = await sb.from("support_messages").select("id, sender, body, created_at").eq("ticket_id", t.id).order("created_at", { ascending: true }).limit(300);
    setMsgs((data ?? []) as Msg[]);
    void sb.rpc("support_user_read");
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 6000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [load]);

  useEffect(() => {
    if (msgs && msgs.length !== count.current) {
      count.current = msgs.length;
      bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const { error: err } = await getBrowserClient().rpc("support_send", { p_body: body });
    setSending(false);
    if (err) {
      setError(err.code === "54000" ? "Muitas mensagens em pouco tempo. Aguarde um pouco." : "Não foi possível enviar. Tente de novo.");
      return;
    }
    setText("");
    await load();
  }

  return (
    <div className="flex flex-col">
      <div className="min-h-64 space-y-2 rounded-2xl border border-white/10 bg-ink-900 p-3">
        {msgs === null && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500">
            <Loader2 size={16} className="animate-spin" /> Carregando…
          </p>
        )}
        {msgs?.length === 0 && (
          <p className="py-10 text-center text-sm text-zinc-500">Escreva sua dúvida ou problema abaixo. Respondemos aqui mesmo, neste chat.</p>
        )}
        {msgs?.map((m) => (
          <div key={m.id} className={cn("flex", m.sender === "user" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm", m.sender === "user" ? "rounded-br-sm bg-gradient-to-br from-gold-300 to-gold-600 text-black" : "rounded-bl-sm bg-ink-700 text-zinc-100")}>
              {m.sender === "admin" && <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-gold-300">Suporte CINEBOX</span>}
              {m.body}
              <span className={cn("mt-1 block text-[10px]", m.sender === "user" ? "text-black/60" : "text-zinc-500")}>
                {new Date(m.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <form onSubmit={send} className="mt-3 flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          rows={2}
          placeholder="Escreva sua mensagem…"
          aria-label="Mensagem para o suporte"
          className="min-h-12 flex-1 resize-none rounded-2xl border border-white/10 bg-ink-800 px-4 py-3 text-sm text-white outline-none focus:border-gold-500/60"
        />
        <button disabled={sending || !text.trim()} aria-label="Enviar" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 text-black transition active:scale-95 disabled:opacity-50">
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  );
}
