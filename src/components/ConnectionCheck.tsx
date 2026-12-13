"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, WifiOff, X } from "lucide-react";

type Probe = { label: string; url: string };
type Result = "ok" | "blocked" | "slow";

/**
 * Detecta, sem afirmar nada que não possa provar, se algum serviço usado pelo CINEBOX não responde
 * (o que pode acontecer com DNS privado ou bloqueadores de anúncios).
 *
 * Como evita falso positivo:
 *  - só testa endereços que o próprio app já usa (nenhum dado pessoal é enviado ou lido);
 *  - o site do próprio CINEBOX precisa responder (senão o problema é a internet, não o bloqueio);
 *  - só conta falha RÁPIDA de conexão/DNS (internet lenta = "slow" = inconclusivo);
 *  - precisa falhar duas vezes seguidas;
 *  - nunca bloqueia o uso: é só um aviso discreto que o usuário pode fechar.
 */
async function check(url: string, own = false): Promise<Result> {
  try {
    await fetch(url, { mode: own ? "same-origin" : "no-cors", cache: "no-store", signal: AbortSignal.timeout(6000) });
    return "ok";
  } catch (e) {
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) return "slow";
    return "blocked";
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ConnectionCheck({ supabaseOrigin, bunnyHost }: { supabaseOrigin: string; bunnyHost: string | null }) {
  const pathname = usePathname();
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const running = useRef(false);
  const hadIssues = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      if (!navigator.onLine) {
        setIssues([]); // sem internet não é DNS: não acusamos nada
        return;
      }
      const probes: Probe[] = [
        { label: "login e dados do CINEBOX", url: `${supabaseOrigin}/auth/v1/health` },
        { label: "imagens dos filmes (TMDB)", url: "https://image.tmdb.org/" },
        ...(bunnyHost ? [{ label: "vídeos", url: `https://${bunnyHost}/` }] : []),
      ];
      const failed = async () => {
        if ((await check("/manifest.webmanifest", true)) !== "ok") return null; // problema geral de internet
        const res = await Promise.all(probes.map(async (p) => ({ p, r: await check(p.url) })));
        return res.filter((x) => x.r === "blocked").map((x) => x.p.label);
      };
      let first = await failed();
      if (first && first.length > 0) {
        await wait(1500);
        const second = await failed();
        first = second ? first.filter((l) => second.includes(l)) : [];
      }
      const list = first ?? [];
      setRecovered(hadIssues.current && list.length === 0);
      hadIssues.current = list.length > 0;
      setIssues(list);
      if (list.length > 0) {
        let was = false;
        try {
          was = sessionStorage.getItem("cinebox:dns-aviso-fechado") === "1";
        } catch {
          /* ignora */
        }
        setClosed(was);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [supabaseOrigin, bunnyHost]);

  useEffect(() => {
    const t = window.setTimeout(() => void run(), 2500);
    const onOnline = () => void run();
    const onProblem = () => void run(); // o player avisa quando o vídeo falha
    window.addEventListener("online", onOnline);
    window.addEventListener("cinebox:network-problem", onProblem);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("cinebox:network-problem", onProblem);
    };
  }, [run]);

  useEffect(() => {
    if (!recovered) return;
    const t = window.setTimeout(() => setRecovered(false), 3000);
    return () => window.clearTimeout(t);
  }, [recovered]);

  if (pathname.startsWith("/assistir")) return null; // o player tem seu próprio aviso de erro

  if (recovered) {
    return (
      <div role="status" className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-md rounded-xl border border-emerald-500/30 bg-ink-900/95 px-4 py-3 text-sm text-emerald-300 shadow-xl md:bottom-4">
        Conexão normalizada.
      </div>
    );
  }
  if (issues.length === 0 || closed) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-md rounded-2xl border border-amber-500/30 bg-ink-900/95 p-4 text-sm shadow-2xl backdrop-blur md:bottom-4"
    >
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => {
          setClosed(true);
          try {
            sessionStorage.setItem("cinebox:dns-aviso-fechado", "1");
          } catch {
            /* ignora */
          }
        }}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-white/10"
      >
        <X size={16} />
      </button>
      <p className="flex items-center gap-2 pr-8 font-medium text-amber-200">
        <WifiOff size={16} className="shrink-0" /> Alguns serviços não responderam
      </p>
      <p className="mt-2 leading-relaxed text-zinc-300">
        Não foi possível alcançar: <strong>{issues.join(", ")}</strong>. Isso <em>pode</em> ser causado por DNS privado ou bloqueador de anúncios
        (como AdGuard DNS ou NextDNS), mas também por instabilidade da internet. Não temos como confirmar o motivo.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-zinc-400">
        No Android, abra Configurações &gt; Rede e internet &gt; DNS privado e teste &quot;Desativado&quot; ou &quot;Automático&quot;, ou libere o
        CINEBOX no seu bloqueador. Depois toque em Tentar novamente.
      </p>
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-2 rounded-full border border-gold-500/50 px-4 py-2 text-sm text-gold-300 transition hover:bg-gold-500/10 disabled:opacity-60"
      >
        {busy && <Loader2 size={14} className="animate-spin" />} Tentar novamente
      </button>
    </div>
  );
}
