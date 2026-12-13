"use client";

import { useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/lib/image-upload";
import { storageUrl } from "@/lib/images";
import { btnGhost, btnDanger } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

/**
 * Escolhe uma imagem na galeria do celular, reduz o tamanho e envia para o Supabase Storage.
 * A imagem fica na nuvem (não depende do aparelho). Mostra prévia, permite trocar e remover.
 * O arquivo antigo é apagado do Storage quando o título é salvo.
 */
export function ImageUploader({
  label,
  bucket,
  objectId,
  value,
  fallbackUrl,
  onChange,
  maxW,
  maxH,
  aspectClass,
  hint,
}: {
  label: string;
  bucket: "posters" | "banners" | "ads";
  objectId: string;
  value: string | null;
  fallbackUrl?: string | null;
  onChange: (path: string | null) => void;
  maxW: number;
  maxH: number;
  aspectClass: string;
  hint?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSrc = value ? storageUrl(bucket, value) : (fallbackUrl ?? null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Escolha um arquivo de imagem.");
      return;
    }
    setBusy(true);
    try {
      const { blob, ext, type } = await compressImage(file, maxW, maxH);
      const path = `${objectId}/${Date.now()}.${ext}`;
      const { error: upError } = await getBrowserClient()
        .storage.from(bucket)
        .upload(path, blob, { contentType: type, cacheControl: "31536000", upsert: false });
      if (upError) throw upError;
      onChange(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar a imagem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-sm text-zinc-400">{label}</p>
      <div className={cn("relative w-full overflow-hidden rounded-xl border border-dashed border-gold-500/30 bg-ink-800", aspectClass)}>
        {previewSrc ? (
          <Image src={previewSrc} alt={`Prévia: ${label}`} fill unoptimized sizes="400px" className="object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-xs text-zinc-600">Sem imagem</div>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="animate-spin text-gold-400" />
          </div>
        )}
      </div>
      {!value && fallbackUrl && <p className="mt-1 text-xs text-zinc-600">Usando a imagem do TMDB. Envie uma para substituir.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <label className={cn(btnGhost, "cursor-pointer")}>
          <ImagePlus size={16} /> {value ? "Trocar imagem" : "Escolher da galeria"}
          <input type="file" accept="image/*" onChange={onPick} disabled={busy} className="sr-only" />
        </label>
        {value && (
          <button type="button" onClick={() => onChange(null)} disabled={busy} className={btnDanger}>
            <Trash2 size={16} /> Remover
          </button>
        )}
      </div>
      {hint && <p className="mt-1 text-xs text-zinc-600">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
