"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { drawCrop, loadBitmap, SIZES, uploadCropped, type Adjust, type Kind } from "@/lib/profilePhoto";

/** Escolhe a foto, deixa ajustar (zoom e posição), envia e salva (campo `name` recebe "photo:<caminho>"). */
export function PhotoField({ kind, name, action, label }: { kind: Kind; name: string; action: (fd: FormData) => void | Promise<void>; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const valueRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [adj, setAdj] = useState<Adjust>({ zoom: 1, ox: 0, oy: 0 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [w, h] = SIZES[kind];

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (bmp && c && ctx) drawCrop(ctx, bmp, w, h, adj);
  }, [bmp, adj, w, h]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setErr(null);
    try {
      const b = await loadBitmap(f);
      setAdj({ zoom: 1, ox: 0, oy: 0 });
      setBmp(b);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível abrir a imagem.");
    }
  }

  async function save() {
    if (!bmp) return;
    setBusy(true);
    setErr(null);
    try {
      const path = await uploadCropped(bmp, kind, adj);
      if (valueRef.current) valueRef.current.value = `photo:${path}`;
      formRef.current?.requestSubmit();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível enviar.");
      setBusy(false);
    }
  }

  const slider = (id: keyof Adjust, text: string, min: number, max: number, step: number) => (
    <label className="block text-xs text-zinc-400">
      {text}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={adj[id]}
        onChange={(e) => setAdj((a) => ({ ...a, [id]: Number(e.target.value) }))}
        className="mt-1 w-full accent-[#d4af37]"
      />
    </label>
  );

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input ref={valueRef} type="hidden" name={name} defaultValue="" />
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      {bmp && (
        <div className="space-y-3">
          <canvas
            ref={canvasRef}
            width={w}
            height={h}
            className={`w-full rounded-xl border border-white/10 bg-black ${kind === "avatar" ? "mx-auto max-w-[220px] rounded-full" : ""}`}
          />
          {slider("zoom", "Zoom", 1, 3, 0.05)}
          {slider("ox", "Mover para os lados", -1, 1, 0.02)}
          {slider("oy", "Mover para cima/baixo", -1, 1, 0.02)}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={save} className="rounded-xl bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2.5 text-sm font-bold text-black active:scale-95 disabled:opacity-60">
              {busy ? "Salvando…" : "Salvar"}
            </button>
            <button type="button" disabled={busy} onClick={() => setBmp(null)} className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-zinc-300 active:scale-95">
              Cancelar
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-gold-500/50 px-5 py-2.5 text-sm font-semibold text-gold-300 hover:bg-gold-500/10 active:scale-95 disabled:opacity-60"
      >
        <Camera size={16} /> {bmp ? "Trocar de foto" : label}
      </button>
      <p className="text-xs text-zinc-500">Só você vê essa foto no seu perfil. Ela não aparece no ranking.</p>
      {err && (
        <p role="alert" className="text-sm text-red-300">
          {err}
        </p>
      )}
    </form>
  );
}
