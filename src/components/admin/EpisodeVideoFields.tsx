"use client";

import { useRef, useState } from "react";
import { Field, inputCls } from "@/components/admin/ui";
import { VideoUploader } from "@/components/admin/VideoUploader";
import { useUploadQueue } from "@/components/admin/UploadQueue";

/** Campos de vídeo de um episódio (link + formato) com envio direto para a Bunny. */
export function EpisodeVideoFields({
  enabled,
  episodeName,
  initialUrl,
  initialFormat,
  episodeId,
  titleId,
}: {
  enabled: boolean;
  episodeName: string;
  initialUrl: string;
  initialFormat: "mp4" | "hls";
  episodeId?: string;
  titleId: string;
}) {
  const queue = useUploadQueue();
  const bgFile = useRef<HTMLInputElement>(null);
  const [bgMsg, setBgMsg] = useState<string | null>(null);
  const [url, setUrl] = useState(initialUrl);
  const [format, setFormat] = useState<"mp4" | "hls">(initialFormat);
  return (
    <>
      <VideoUploader
        enabled={enabled}
        titleHint={episodeName}
        onUploaded={(u) => {
          setUrl(u);
          setFormat("hls");
        }}
      />
      {enabled && episodeId && (
        <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-3">
          <button
            type="button"
            onClick={() => bgFile.current?.click()}
            className="rounded-full bg-gradient-to-r from-gold-300 to-gold-600 px-5 py-2.5 text-sm font-semibold text-black"
          >
            Enviar em segundo plano
          </button>
          <input
            ref={bgFile}
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (!file.type.startsWith("video/")) {
                setBgMsg("Escolha um arquivo de vídeo.");
                return;
              }
              queue.enqueue(file, episodeName, { kind: "episode", id: episodeId }, `/admin/titulos/${titleId}/episodios`);
              setBgMsg("Enviando em segundo plano. Acompanhe no painel de envios; o vídeo é ligado ao episódio sozinho.");
            }}
          />
          {bgMsg && <p className="mt-2 text-xs text-zinc-300">{bgMsg}</p>}
        </div>
      )}
      <Field label="Link do vídeo (https)" hint="Somente vídeo que você tem autorização para distribuir.">
        <input name="video_url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className={inputCls} />
      </Field>
      <Field label="Formato">
        <select name="video_format" value={format} onChange={(e) => setFormat(e.target.value as "mp4" | "hls")} className={inputCls}>
          <option value="mp4">MP4</option>
          <option value="hls">HLS (.m3u8)</option>
        </select>
      </Field>
    </>
  );
}
