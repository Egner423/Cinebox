"use client";

import { useRef, useState } from "react";
import { nativeUploadAvailable, pickNativeVideos, type PickedVideo } from "@/lib/nativeUpload";

/** Botão "escolher vídeo": no app novo usa o seletor nativo (envio continua com o app fechado); no navegador, o seletor normal. */
export function VideoPickButton({
  multiple = false,
  disabled,
  className,
  children,
  onPicked,
}: {
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
  onPicked: (items: PickedVideo[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  async function click() {
    setErr(null);
    if (nativeUploadAvailable()) {
      try {
        const items = await pickNativeVideos(multiple);
        if (items.length) onPicked(items.filter((i) => i.size > 0));
      } catch {
        setErr("Não foi possível abrir o seletor de vídeos.");
      }
      return;
    }
    input.current?.click();
  }

  return (
    <>
      <button type="button" disabled={disabled} onClick={click} className={className}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("video/"));
          e.target.value = "";
          if (list.length) onPicked(list.map((file) => ({ name: file.name, size: file.size, file })));
        }}
      />
      {err && <p className="mt-1 text-xs text-red-300">{err}</p>}
    </>
  );
}
