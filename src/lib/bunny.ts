import "server-only";

/**
 * Bunny Stream (hospedagem de vídeo). A chave de API fica SÓ no servidor.
 * O navegador recebe apenas uma assinatura temporária para enviar UM vídeo.
 */
export type BunnyConfig = { libraryId: string; apiKey: string; cdnHost: string };

export function bunnyConfig(): BunnyConfig | null {
  const libraryId = (process.env.BUNNY_STREAM_LIBRARY_ID ?? "").trim();
  const apiKey = (process.env.BUNNY_STREAM_API_KEY ?? "").trim();
  const cdnHost = (process.env.BUNNY_STREAM_CDN_HOSTNAME ?? "")
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  if (!/^\d{1,12}$/.test(libraryId) || !apiKey || !cdnHost) return null;
  return { libraryId, apiKey, cdnHost };
}

export const bunnyEnabled = () => bunnyConfig() !== null;
