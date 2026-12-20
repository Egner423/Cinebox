"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { bulkImportTitles, type BulkItem } from "@/app/admin/actions";
import { btnGold, inputCls } from "@/components/admin/ui";

const STATUS: Record<BulkItem["status"], { label: string; cls: string }> = {
  importado: { label: "Importado", cls: "text-emerald-300" },
  ja_existe: { label: "Já existe", cls: "text-amber-300" },
  nao_encontrado: { label: "Não encontrado", cls: "text-red-300" },
  erro: { label: "Erro", cls: "text-red-300" },
};

export function BulkImport() {
  const [kind, setKind] = useState<"movie" | "series">("movie");
  const [anime, setAnime] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<BulkItem[] | null>(null);
  const [pending, start] = useTransition();

  const count = text.split(/\r?\n/).filter((l) => l.trim()).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setItems(null);
    start(async () => {
      const r = await bulkImportTitles(kind, text, anime);
      if (!r.ok) setError(r.error);
      else {
        setItems(r.items);
        if (r.items.every((i) => i.status === "importado")) setText("");
      }
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3">
        <div className="flex gap-2" role="radiogroup" aria-label="Tipo">
          {(["movie", "series"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-full border px-4 py-1.5 text-sm transition ${kind === k ? "border-gold-500 bg-gold-500/15 text-gold-300" : "border-white/10 bg-white/5 text-zinc-300"}`}
            >
              {k === "movie" ? "Filmes" : "Séries"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={anime} onChange={(e) => setAnime(e.target.checked)} className="size-5 accent-[#d4af37]" />
          Marcar como anime (vai para a aba Animes; escolha acima Filmes ou Séries, conforme o anime)
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={"Um nome por linha. Exemplo:\nMatrix (1999)\nOs Vingadores\nTitanic"}
          aria-label="Lista de títulos"
          className={inputCls + " font-mono"}
        />
        <p className="text-xs text-zinc-500">
          {kind === "series"
            ? "Até 5 séries por vez. O app cria a série, todas as temporadas e todos os episódios já lançados (com nome, sinopse e imagem). "
            : "Até 20 por vez. "}
          Para nomes repetidos, coloque o ano entre parênteses. Tudo entra como <strong>rascunho</strong>, sem vídeo e sem aparecer para os usuários.
        </p>
        {error && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending || count === 0} className={btnGold + " disabled:opacity-60"}>
          {pending ? (
            <span className="flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> {kind === "series" ? "Importando séries e episódios… pode levar um pouco" : "Importando…"}
            </span>
          ) : (
            `Importar${count ? ` ${count} título(s)` : ""}`
          )}
        </button>
      </form>

      {items && (
        <ul className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-ink-900">
          {items.map((i) => (
            <li key={i.line} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate text-white">{i.title ?? i.line}</p>
                {i.title && i.title !== i.line && <p className="truncate text-xs text-zinc-500">Você digitou: {i.line}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className={`text-xs ${STATUS[i.status].cls}`}>
                  {STATUS[i.status].label}
                  {i.status === "importado" && i.seasons !== undefined && i.seasons > 0 && ` · ${i.seasons} temp. · ${i.episodes} ep.`}
                  {i.status === "importado" && i.seasons === 0 && kind === "series" && " · sem episódios lançados"}
                </span>
                {i.id && (
                  <Link href={`/admin/titulos/${i.id}`} className="text-xs text-gold-400 hover:underline">
                    Abrir
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
