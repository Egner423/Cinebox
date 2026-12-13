"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { AdPlayer } from "@/components/AdPlayer";
import { Card, Field, btnGhost, btnGold, inputCls } from "@/components/admin/ui";
import { saveAd, type AdInput } from "@/app/admin/actions";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/lib/image-upload";
import { storageUrl } from "@/lib/images";

function videoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler o vídeo."));
    };
    v.src = url;
  });
}

export function AdForm({ initial, isNew }: { initial: AdInput; isNew: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const set = <K extends keyof AdInput>(k: K, v: AdInput[K]) => setF((s) => ({ ...s, [k]: v }));

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMsg(null);
    setBusy(true);
    try {
      const isVideo = file.type.startsWith("video/");
      if (!isVideo && !file.type.startsWith("image/")) throw new Error("Escolha uma imagem ou um vídeo.");
      if (isVideo && file.size > 50 * 1024 * 1024) throw new Error("O vídeo passa de 50 MB. Use um arquivo menor.");

      let blob: Blob = file;
      let ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
      let type = file.type;
      let seconds = f.duration_seconds;
      if (isVideo) {
        seconds = Math.max(3, Math.floor(await videoDuration(file)));
      } else {
        const c = await compressImage(file, 1280, 1280);
        blob = c.blob;
        ext = c.ext;
        type = c.type;
      }
      const path = `${f.id}/${Date.now()}.${ext}`;
      const { error } = await getBrowserClient().storage.from("ads").upload(path, blob, { contentType: type, cacheControl: "31536000" });
      if (error) throw error;
      setF((s) => ({ ...s, media_path: path, media_type: isVideo ? "video" : "image", duration_seconds: seconds }));
      setPreviewKey((k) => k + 1);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Falha no envio." });
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await saveAd(f);
      if (res.ok) {
        setMsg({ ok: true, text: res.message ?? "Salvo." });
        if (isNew) router.replace(`/admin/anuncios/${f.id}`);
        else router.refresh();
      } else setMsg({ ok: false, text: res.error });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card className="space-y-4">
        <Field label="Título *">
          <input required maxLength={120} value={f.title} onChange={(e) => set("title", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Descrição (opcional)">
          <textarea rows={2} maxLength={300} value={f.description} onChange={(e) => set("description", e.target.value)} className={inputCls} />
        </Field>
        <Field label="Link de destino (opcional)" hint="Abre em outra aba quando o usuário toca no anúncio.">
          <input type="url" value={f.link_url} onChange={(e) => set("link_url", e.target.value)} placeholder="https://…" className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duração (segundos)" hint={f.media_type === "video" ? "Calculada pelo vídeo." : "3 a 120."}>
            <input
              type="number"
              min={3}
              max={120}
              value={f.duration_seconds}
              readOnly={f.media_type === "video" && !!f.media_path}
              onChange={(e) => set("duration_seconds", Number(e.target.value))}
              className={inputCls}
            />
          </Field>
          <Field label="Ordem" hint="Menor aparece antes.">
            <input type="number" value={f.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} className={inputCls} />
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} className="size-5 accent-[#d4af37]" />
          Anúncio ativo
        </label>
      </Card>

      <Card className="space-y-3">
        <p className="text-sm font-semibold text-gold-300">Mídia do anúncio *</p>
        {f.media_path ? (
          <div key={previewKey} className="relative mx-auto aspect-video max-w-xl overflow-hidden rounded-xl border border-white/10">
            <AdPlayer
              preview
              ad={{
                title: f.title || "Título do anúncio",
                description: f.description || null,
                media_type: f.media_type,
                media_path: f.media_path,
                duration_seconds: Math.max(3, f.duration_seconds || 3),
                link_url: f.link_url || null,
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-zinc-500">Nenhuma mídia enviada.</p>
        )}
        {f.media_path && (
          <a href={storageUrl("ads", f.media_path)} target="_blank" rel="noopener noreferrer" className="text-xs text-zinc-500 underline">
            Abrir arquivo original
          </a>
        )}
        <label className={btnGhost + " cursor-pointer"}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {f.media_path ? "Trocar mídia" : "Escolher imagem ou vídeo"}
          <input type="file" accept="image/*,video/*" onChange={onPick} disabled={busy} className="sr-only" />
        </label>
        <p className="text-xs text-zinc-600">Vídeo até 50 MB (MP4 recomendado). Imagens são reduzidas automaticamente.</p>
      </Card>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>
          {msg.text}
        </p>
      )}
      <button disabled={pending || busy} className={btnGold}>
        {pending && <Loader2 size={16} className="animate-spin" />} Salvar anúncio
      </button>
    </form>
  );
}
