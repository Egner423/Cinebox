"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { uploadProfilePhoto } from "@/lib/profilePhoto";

/** Escolhe a foto, envia e salva pelo formulário (campo `name` recebe "photo:<caminho>"). */
export function PhotoField({ kind, name, action, label }: { kind: "avatar" | "cover"; name: string; action: (fd: FormData) => void | Promise<void>; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const valueRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      const path = await uploadProfilePhoto(f, kind);
      if (valueRef.current) valueRef.current.value = `photo:${path}`;
      formRef.current?.requestSubmit();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível enviar.");
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} action={action} className="space-y-2">
      <input ref={valueRef} type="hidden" name={name} defaultValue="" />
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-gold-500/50 px-5 py-2.5 text-sm font-semibold text-gold-300 hover:bg-gold-500/10 active:scale-95 disabled:opacity-60"
      >
        <Camera size={16} /> {busy ? "Enviando…" : label}
      </button>
      <p className="text-xs text-zinc-500">A foto é recortada e só você a vê no seu perfil. Não aparece no ranking.</p>
      {err && (
        <p role="alert" className="text-sm text-red-300">
          {err}
        </p>
      )}
    </form>
  );
}
