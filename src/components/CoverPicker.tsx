"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ImageIcon, X } from "lucide-react";
import { PhotoField } from "@/components/PhotoField";
import { COVERS } from "@/lib/avatars";
import { updateCover } from "@/app/actions";

export function CoverPicker() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-4 py-2 text-sm font-semibold text-white backdrop-blur active:scale-95"
      >
        <ImageIcon size={16} /> Editar capa
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-[200] flex items-end bg-black/70 sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label="Editar capa">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-ink-900 p-5 sm:max-w-md sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-white">Capa do perfil</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="rounded-full p-2 text-zinc-400 hover:bg-white/10">
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {Object.entries(COVERS).map(([k, c]) => (
                <form key={k} action={updateCover}>
                  <input type="hidden" name="cover" value={`grad:${k}`} />
                  <button className="h-20 w-full rounded-xl border border-white/10 text-sm font-semibold text-white active:scale-95" style={{ background: c.css }}>
                    {c.label}
                  </button>
                </form>
              ))}
            </div>
            <div className="mt-5 border-t border-white/10 pt-4">
              <PhotoField kind="cover" name="cover" action={updateCover} label="Usar foto da galeria" />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
