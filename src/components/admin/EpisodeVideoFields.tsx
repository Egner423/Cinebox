"use client";

import { useState } from "react";
import { Field, inputCls } from "@/components/admin/ui";
import { VideoUploader } from "@/components/admin/VideoUploader";

/** Campos de vídeo de um episódio (link + formato) com envio direto para a Bunny. */
export function EpisodeVideoFields({
  enabled,
  episodeName,
  initialUrl,
  initialFormat,
}: {
  enabled: boolean;
  episodeName: string;
  initialUrl: string;
  initialFormat: "mp4" | "hls";
}) {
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
